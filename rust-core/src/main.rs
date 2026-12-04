use std::{
    collections::{hash_map::RandomState, HashMap},
    fs,
    hash::{BuildHasher, Hasher},
    net::SocketAddr,
    path::PathBuf,
    sync::Arc,
    time::{Duration, Instant, SystemTime, UNIX_EPOCH},
};

use axum::{
    extract::{Path, Request, State},
    http::{header, HeaderName, HeaderValue, Method, StatusCode},
    middleware::{self, Next},
    response::IntoResponse,
    routing::{get, post},
    Json, Router,
};
use serde::{Deserialize, Serialize};
use tokio::{
    process::Command,
    sync::{RwLock, Semaphore},
    time::timeout,
};

#[derive(Clone)]
struct AppState {
    adb_path: PathBuf,
    concurrency_pool: Arc<Semaphore>,
    max_concurrent: usize,
    bridge_token: String,
    allowed_origins: Arc<Vec<String>>,
    size_cache: Arc<RwLock<HashMap<String, (u32, u32, Instant)>>>,
}

#[derive(Serialize)]
struct HealthResponse {
    ok: bool,
    bridge: &'static str,
    engine: &'static str,
    version: &'static str,
    adb_path: String,
    #[serde(rename = "adbAvailable")]
    adb_available: bool,
    #[serde(rename = "controlAvailable")]
    control_available: bool,
    #[serde(rename = "requireToken")]
    require_token: bool,
    #[serde(rename = "deviceCount")]
    device_count: usize,
    max_concurrent_devices: usize,
    available_permits: usize,
}

#[derive(Serialize)]
struct AdbDevice {
    serial: String,
    state: String,
    status: String,
    model: String,
    transport: &'static str,
}

#[derive(Serialize)]
struct DevicesResponse {
    success: bool,
    engine: &'static str,
    latency_ms: u128,
    devices: Vec<AdbDevice>,
}

#[derive(Serialize)]
struct WakeResponse {
    success: bool,
    serial: String,
    woke: bool,
    latency_ms: u128,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct ControlRequest {
    action: String,
    x: Option<f64>,
    y: Option<f64>,
    x_pct: Option<f64>,
    y_pct: Option<f64>,
    x1: Option<f64>,
    y1: Option<f64>,
    x2: Option<f64>,
    y2: Option<f64>,
    x1_pct: Option<f64>,
    y1_pct: Option<f64>,
    x2_pct: Option<f64>,
    y2_pct: Option<f64>,
    direction: Option<String>,
    duration_ms: Option<f64>,
    keycode: Option<String>,
    text: Option<String>,
    submit: Option<bool>,
}

#[derive(Deserialize)]
struct WirelessRequest {
    mode: Option<String>,
    address: String,
    code: Option<String>,
}

fn token_file_path() -> PathBuf {
    if let Ok(custom) = std::env::var("RUST_CORE_TOKEN_FILE") {
        let trimmed = custom.trim();
        if !trimmed.is_empty() {
            return PathBuf::from(trimmed);
        }
    }
    PathBuf::from("data").join(".rust-core-token")
}

fn generate_and_persist_token() -> (String, Option<PathBuf>) {
    if let Ok(t) = std::env::var("PHONE_BRIDGE_TOKEN") {
        let trimmed = t.trim();
        if !trimmed.is_empty() {
            return (trimmed.to_string(), None);
        }
    }
    let nanos = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_nanos())
        .unwrap_or(0);
    let pid = std::process::id() as u64;
    let mut out = String::with_capacity(48);
    for i in 0..6u64 {
        let mut h = RandomState::new().build_hasher();
        h.write_u128(nanos ^ ((i as u128) << 64));
        h.write_u64(pid.wrapping_mul(0x9E37_79B9_7F4A_7C15).wrapping_add(i));
        out.push_str(&format!("{:08x}", (h.finish() & 0xffff_ffff) as u32));
    }
    let fp = token_file_path();
    if let Some(parent) = fp.parent() {
        let _ = fs::create_dir_all(parent);
    }
    let _ = fs::write(&fp, &out);
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        let _ = fs::set_permissions(&fp, fs::Permissions::from_mode(0o600));
    }
    (out, Some(fp))
}

fn constant_time_eq(a: &str, b: &str) -> bool {
    let ab = a.as_bytes();
    let bb = b.as_bytes();
    if ab.len() != bb.len() {
        return false;
    }
    let mut diff = 0u8;
    for (x, y) in ab.iter().zip(bb.iter()) {
        diff |= x ^ y;
    }
    diff == 0
}

fn resolve_allowed_origins() -> Vec<String> {
    if let Ok(raw) = std::env::var("PHONE_BRIDGE_WEB_ORIGIN") {
        let list: Vec<String> = raw
            .split(',')
            .map(|s| s.trim().to_string())
            .filter(|s| !s.is_empty())
            .collect();
        if !list.is_empty() {
            return list;
        }
    }
    vec![
        "https://phone-commander-uat.vercel.app".to_string(),
        "http://localhost:3000".to_string(),
        "http://127.0.0.1:3000".to_string(),
    ]
}

fn resolve_adb_path() -> PathBuf {
    let exe_name = if cfg!(windows) { "adb.exe" } else { "adb" };
    if let Ok(p) = std::env::var("ADB_PATH") {
        let pb = PathBuf::from(p.trim());
        if pb.exists() {
            return pb;
        }
    }
    if let Ok(sdk) = std::env::var("ANDROID_HOME") {
        let pb = PathBuf::from(sdk).join("platform-tools").join(exe_name);
        if pb.exists() {
            return pb;
        }
    }
    let mut candidates: Vec<PathBuf> = vec![
        PathBuf::from("bin").join("platform-tools").join(exe_name),
        PathBuf::from("..").join(".tools").join("android-sdk").join("platform-tools").join(exe_name),
        PathBuf::from("..").join("..").join(".tools").join("android-sdk").join("platform-tools").join(exe_name),
    ];
    if let Ok(exe) = std::env::current_exe() {
        if let Some(dir) = exe.parent() {
            candidates.push(dir.join("..").join("..").join("..").join(".tools").join("android-sdk").join("platform-tools").join(exe_name));
        }
    }
    if let Ok(local_app) = std::env::var("LOCALAPPDATA") {
        candidates.push(PathBuf::from(local_app).join("Android").join("Sdk").join("platform-tools").join(exe_name));
    }
    if cfg!(windows) {
        candidates.push(PathBuf::from(r"C:\platform-tools\adb.exe"));
    }
    for c in candidates {
        if c.exists() {
            return c;
        }
    }
    PathBuf::from(exe_name)
}

fn is_valid_serial(s: &str) -> bool {
    !s.is_empty()
        && s.len() <= 64
        && s.bytes()
            .all(|b| b.is_ascii_alphanumeric() || matches!(b, b'.' | b'_' | b':' | b'-'))
}

fn is_valid_ipv4_port(addr: &str) -> bool {
    let Some((ip, port_str)) = addr.rsplit_once(':') else { return false };
    let Ok(port) = port_str.parse::<u16>() else { return false };
    if port == 0 {
        return false;
    }
    let octets: Vec<&str> = ip.split('.').collect();
    octets.len() == 4 && octets.iter().all(|o| o.parse::<u8>().is_ok())
}

fn has_disallowed_control_chars(input: &str) -> bool {
    input.chars().any(|ch| {
        let cp = ch as u32;
        (cp < 0x20 && ch != '\n' && ch != '\r' && ch != '\t') || cp == 0x7F
    })
}

fn escape_adb_single_line(line: &str) -> String {
    let mut out = String::with_capacity(line.len() * 2);
    for ch in line.chars().take(500) {
        if (ch as u32) < 0x20 || (ch as u32) == 0x7F {
            continue;
        }
        match ch {
            ' ' => out.push_str("%s"),
            '\\' => out.push_str("\\\\"),
            '&' | '|' | ';' | '<' | '>' | '(' | ')' | '$' | '`' | '"' | '\'' | '*' | '?' | '[' | ']' | '#' | '~' | '=' | '%' => {
                out.push('\\');
                out.push(ch);
            }
            _ => out.push(ch),
        }
    }
    out
}

fn map_coord(pct: Option<f64>, px: Option<f64>, max_dim: u32) -> Result<i64, &'static str> {
    let max_idx = max_dim.saturating_sub(1) as i64;
    if let Some(p) = pct {
        if !p.is_finite() || !(0.0..=1.0).contains(&p) {
            return Err("Tọa độ tỷ lệ phải nằm trong khoảng [0.0, 1.0].");
        }
        return Ok(((p * (max_idx as f64)).round() as i64).clamp(0, max_idx));
    }
    if let Some(v) = px {
        if !v.is_finite() || v < 0.0 || v > (max_idx as f64) {
            return Err("Tọa độ pixel nằm ngoài phạm vi màn hình.");
        }
        return Ok((v.round() as i64).clamp(0, max_idx));
    }
    Err("Thiếu tọa độ điều khiển.")
}

async fn run_adb_raw(adb: &PathBuf, args: &[&str], timeout_ms: u64) -> Result<(i32, Vec<u8>, Vec<u8>), String> {
    let mut cmd = Command::new(adb);
    cmd.args(args);
    #[cfg(windows)]
    {
        cmd.creation_flags(0x0800_0000);
    }
    let fut = cmd.output();
    match timeout(Duration::from_millis(timeout_ms), fut).await {
        Ok(Ok(output)) => Ok((output.status.code().unwrap_or(-1), output.stdout, output.stderr)),
        Ok(Err(e)) => Err(format!("Failed to spawn adb: {e}")),
        Err(_) => Err(format!("adb timed out after {timeout_ms}ms")),
    }
}

async fn parse_adb_devices(adb: &PathBuf) -> Result<Vec<AdbDevice>, String> {
    match run_adb_raw(adb, &["devices", "-l"], 6000).await {
        Ok((0, stdout, _)) => {
            let text = String::from_utf8_lossy(&stdout);
            let mut devices = Vec::new();
            for line in text.lines().skip(1) {
                let trimmed = line.trim();
                if trimmed.is_empty() || trimmed.starts_with('*') {
                    continue;
                }
                let mut parts = trimmed.split_whitespace();
                let Some(serial) = parts.next() else { continue };
                let Some(dev_state) = parts.next() else { continue };
                if !is_valid_serial(serial) {
                    continue;
                }
                let mut model = serial.to_string();
                for token in parts {
                    if let Some(m) = token.strip_prefix("model:") {
                        model = m.replace('_', " ");
                    }
                }
                let transport = if serial.contains(':') { "wireless" } else { "usb" };
                devices.push(AdbDevice {
                    serial: serial.to_string(),
                    state: dev_state.to_string(),
                    status: dev_state.to_string(),
                    model,
                    transport,
                });
            }
            Ok(devices)
        }
        Ok((code, _, stderr)) => Err(format!("adb exited {code}: {}", String::from_utf8_lossy(&stderr).trim())),
        Err(err) => Err(err),
    }
}

async fn ensure_device_ready(adb: &PathBuf, serial: &str) -> Result<(), (StatusCode, String)> {
    match parse_adb_devices(adb).await {
        Ok(devices) => {
            if devices.iter().any(|d| d.serial == serial && d.state == "device") {
                Ok(())
            } else {
                Err((
                    StatusCode::CONFLICT,
                    format!("Thiết bị Android '{serial}' không có mặt hoặc chưa ở trạng thái sẵn sàng (device)."),
                ))
            }
        }
        Err(err) => Err((StatusCode::SERVICE_UNAVAILABLE, err)),
    }
}

async fn get_screen_size(state: &AppState, serial: &str) -> (u32, u32) {
    {
        let guard = state.size_cache.read().await;
        if let Some((w, h, at)) = guard.get(serial) {
            if at.elapsed() < Duration::from_secs(30) {
                return (*w, *h);
            }
        }
    }
    let mut size = (1080u32, 2340u32);
    if let Ok((0, out, _)) = run_adb_raw(&state.adb_path, &["-s", serial, "shell", "wm", "size"], 5000).await {
        let text = String::from_utf8_lossy(&out);
        for token in text.split_whitespace() {
            if let Some((w_s, h_s)) = token.split_once('x') {
                if let (Ok(w), Ok(h)) = (w_s.parse::<u32>(), h_s.parse::<u32>()) {
                    if w > 100 && h > 100 {
                        size = (w, h);
                    }
                }
            }
        }
    }
    let mut guard = state.size_cache.write().await;
    guard.insert(serial.to_string(), (size.0, size.1, Instant::now()));
    size
}

async fn cors_and_auth_middleware(
    State(state): State<AppState>,
    req: Request,
    next: Next,
) -> impl IntoResponse {
    let origin = req
        .headers()
        .get(header::ORIGIN)
        .and_then(|v| v.to_str().ok())
        .map(|s| s.to_string());

    // Origin allowlist check is independent of token auth
    if let Some(ref orig) = origin {
        if !state.allowed_origins.iter().any(|allowed| allowed == orig) {
            return (
                StatusCode::FORBIDDEN,
                Json(serde_json::json!({ "error": "Origin không được phép." })),
            )
                .into_response();
        }
    }

    let add_cors = |mut resp: axum::response::Response| -> axum::response::Response {
        let headers = resp.headers_mut();
        if let Some(ref orig) = origin {
            if let Ok(val) = HeaderValue::from_str(orig) {
                headers.insert(header::ACCESS_CONTROL_ALLOW_ORIGIN, val);
                headers.insert(header::VARY, HeaderValue::from_static("Origin"));
            }
        }
        headers.insert(
            header::ACCESS_CONTROL_ALLOW_METHODS,
            HeaderValue::from_static("GET, POST, OPTIONS"),
        );
        headers.insert(
            header::ACCESS_CONTROL_ALLOW_HEADERS,
            HeaderValue::from_static("Content-Type, X-Bridge-Token"),
        );
        headers.insert(
            HeaderName::from_static("access-control-allow-private-network"),
            HeaderValue::from_static("true"),
        );
        headers.insert(header::CACHE_CONTROL, HeaderValue::from_static("no-store"));
        resp
    };

    if req.method() == Method::OPTIONS {
        return add_cors(StatusCode::NO_CONTENT.into_response());
    }

    // Require X-Bridge-Token on ALL business routes (even when Origin header is absent)
    if req.uri().path() != "/health" {
        let provided = req
            .headers()
            .get("x-bridge-token")
            .and_then(|v| v.to_str().ok())
            .unwrap_or("");
        if !constant_time_eq(provided, &state.bridge_token) {
            return add_cors(
                (
                    StatusCode::UNAUTHORIZED,
                    Json(serde_json::json!({
                        "error": "Thiếu hoặc sai X-Bridge-Token."
                    })),
                )
                    .into_response(),
            );
        }
    }

    add_cors(next.run(req).await)
}

async fn health(State(state): State<AppState>) -> Json<HealthResponse> {
    let adb_ok = matches!(run_adb_raw(&state.adb_path, &["version"], 4000).await, Ok((0, _, _)));
    let device_count = if adb_ok {
        parse_adb_devices(&state.adb_path)
            .await
            .map(|list| list.into_iter().filter(|d| d.state == "device").count())
            .unwrap_or(0)
    } else {
        0
    };
    Json(HealthResponse {
        ok: true,
        bridge: "phone-commander-rust-core",
        engine: "phone-commander-rust-core",
        version: env!("CARGO_PKG_VERSION"),
        adb_path: state.adb_path.display().to_string(),
        adb_available: adb_ok,
        control_available: adb_ok,
        require_token: true,
        device_count,
        max_concurrent_devices: state.max_concurrent,
        available_permits: state.concurrency_pool.available_permits(),
    })
}

async fn list_devices(State(state): State<AppState>) -> impl IntoResponse {
    let started = Instant::now();
    match parse_adb_devices(&state.adb_path).await {
        Ok(devices) => (
            StatusCode::OK,
            Json(DevicesResponse {
                success: true,
                engine: "rust-core",
                latency_ms: started.elapsed().as_millis(),
                devices,
            }),
        )
            .into_response(),
        Err(err) => (
            StatusCode::BAD_GATEWAY,
            Json(serde_json::json!({ "success": false, "error": err })),
        )
            .into_response(),
    }
}

async fn device_size(State(state): State<AppState>, Path(serial): Path<String>) -> impl IntoResponse {
    if !is_valid_serial(&serial) {
        return (StatusCode::BAD_REQUEST, Json(serde_json::json!({ "error": "Serial không hợp lệ." }))).into_response();
    }
    if let Err((status, msg)) = ensure_device_ready(&state.adb_path, &serial).await {
        return (status, Json(serde_json::json!({ "error": msg }))).into_response();
    }
    let (width, height) = get_screen_size(&state, &serial).await;
    (StatusCode::OK, Json(serde_json::json!({ "width": width, "height": height, "engine": "rust-core" }))).into_response()
}

async fn control_device(
    State(state): State<AppState>,
    Path(serial): Path<String>,
    Json(req): Json<ControlRequest>,
) -> impl IntoResponse {
    if !is_valid_serial(&serial) {
        return (StatusCode::BAD_REQUEST, Json(serde_json::json!({ "error": "Serial không hợp lệ." }))).into_response();
    }
    let started = Instant::now();

    // Validate schema BEFORE touching ADB
    match req.action.as_str() {
        "tap" => {
            if let Err(e) = map_coord(req.x_pct, req.x, 1080) {
                return (StatusCode::BAD_REQUEST, Json(serde_json::json!({ "error": e }))).into_response();
            }
            if let Err(e) = map_coord(req.y_pct, req.y, 2340) {
                return (StatusCode::BAD_REQUEST, Json(serde_json::json!({ "error": e }))).into_response();
            }
        }
        "swipe" => {
            if let Some(d) = req.duration_ms {
                if !d.is_finite() || !(80.0..=2000.0).contains(&d) {
                    return (StatusCode::BAD_REQUEST, Json(serde_json::json!({ "error": "durationMs phải là số hữu hạn từ 80 đến 2000." }))).into_response();
                }
            }
            let valid_dir = matches!(req.direction.as_deref(), Some("up" | "down" | "left" | "right"));
            if !valid_dir {
                if req.direction.is_some() {
                    return (StatusCode::BAD_REQUEST, Json(serde_json::json!({ "error": "Hướng vuốt chỉ hỗ trợ up/down/left/right." }))).into_response();
                }
                if map_coord(req.x1_pct, req.x1, 1080).is_err()
                    || map_coord(req.y1_pct, req.y1, 2340).is_err()
                    || map_coord(req.x2_pct, req.x2, 1080).is_err()
                    || map_coord(req.y2_pct, req.y2, 2340).is_err()
                {
                    return (StatusCode::BAD_REQUEST, Json(serde_json::json!({ "error": "Tọa độ swipe không hợp lệ." }))).into_response();
                }
            }
        }
        "key" => {
            let key = req.keycode.as_deref().unwrap_or("").to_uppercase();
            let allowed = matches!(
                key.as_str(),
                "HOME" | "BACK" | "APP_SWITCH" | "POWER" | "WAKEUP" | "VOLUME_UP" | "VOLUME_DOWN" | "ENTER" | "DEL" | "MEDIA_PLAY_PAUSE"
            );
            if !allowed {
                return (StatusCode::BAD_REQUEST, Json(serde_json::json!({ "error": format!("Phím không hỗ trợ: {key}") }))).into_response();
            }
        }
        "wake" => {}
        "text" => {
            let text = req.text.as_deref().unwrap_or("");
            if text.is_empty() || text.len() > 500 {
                return (StatusCode::BAD_REQUEST, Json(serde_json::json!({ "error": "Nội dung văn bản phải từ 1 đến 500 ký tự." }))).into_response();
            }
            if has_disallowed_control_chars(text) {
                return (StatusCode::BAD_REQUEST, Json(serde_json::json!({ "error": "Văn bản chứa ký tự điều khiển không được phép." }))).into_response();
            }
        }
        other => {
            return (StatusCode::BAD_REQUEST, Json(serde_json::json!({ "error": format!("Hành động không hỗ trợ: {other}") }))).into_response();
        }
    }

    if let Err((status, msg)) = ensure_device_ready(&state.adb_path, &serial).await {
        return (status, Json(serde_json::json!({ "error": msg }))).into_response();
    }

    let _permit = state.concurrency_pool.acquire().await.ok();

    match req.action.as_str() {
        "tap" => {
            let (w, h) = get_screen_size(&state, &serial).await;
            let x = match map_coord(req.x_pct, req.x, w) {
                Ok(v) => v,
                Err(e) => return (StatusCode::BAD_REQUEST, Json(serde_json::json!({ "error": e }))).into_response(),
            };
            let y = match map_coord(req.y_pct, req.y, h) {
                Ok(v) => v,
                Err(e) => return (StatusCode::BAD_REQUEST, Json(serde_json::json!({ "error": e }))).into_response(),
            };
            let xs = x.to_string();
            let ys = y.to_string();
            match run_adb_raw(&state.adb_path, &["-s", &serial, "shell", "input", "tap", &xs, &ys], 8000).await {
                Ok((0, _, _)) => (
                    StatusCode::OK,
                    Json(serde_json::json!({
                        "ok": true, "engine": "rust-core", "action": "tap", "serial": serial, "x": x, "y": y,
                        "latency_ms": started.elapsed().as_millis()
                    })),
                ).into_response(),
                Ok((c, _, err)) => (StatusCode::BAD_GATEWAY, Json(serde_json::json!({ "error": format!("adb tap lỗi ({c}): {}", String::from_utf8_lossy(&err).trim()) }))).into_response(),
                Err(e) => (StatusCode::BAD_GATEWAY, Json(serde_json::json!({ "error": e }))).into_response(),
            }
        }
        "swipe" => {
            let (w, h) = get_screen_size(&state, &serial).await;
            let max_x = w.saturating_sub(1) as i64;
            let max_y = h.saturating_sub(1) as i64;
            let (x1, y1, x2, y2) = match req.direction.as_deref() {
                Some("up") => (max_x / 2, (max_y * 3) / 4, max_x / 2, max_y / 4),
                Some("down") => (max_x / 2, max_y / 4, max_x / 2, (max_y * 3) / 4),
                Some("left") => ((max_x * 4) / 5, max_y / 2, max_x / 5, max_y / 2),
                Some("right") => (max_x / 5, max_y / 2, (max_x * 4) / 5, max_y / 2),
                _ => match (
                    map_coord(req.x1_pct, req.x1, w),
                    map_coord(req.y1_pct, req.y1, h),
                    map_coord(req.x2_pct, req.x2, w),
                    map_coord(req.y2_pct, req.y2, h),
                ) {
                    (Ok(a), Ok(b), Ok(c), Ok(d)) => (a, b, c, d),
                    _ => return (StatusCode::BAD_REQUEST, Json(serde_json::json!({ "error": "Tọa độ swipe không hợp lệ." }))).into_response(),
                },
            };
            let dur = (req.duration_ms.unwrap_or(280.0).round() as u64).clamp(80, 2000).to_string();
            let (s1, s2, s3, s4) = (x1.to_string(), y1.to_string(), x2.to_string(), y2.to_string());
            match run_adb_raw(&state.adb_path, &["-s", &serial, "shell", "input", "swipe", &s1, &s2, &s3, &s4, &dur], 8000).await {
                Ok((0, _, _)) => (
                    StatusCode::OK,
                    Json(serde_json::json!({
                        "ok": true, "engine": "rust-core", "action": "swipe", "serial": serial,
                        "x1": x1, "y1": y1, "x2": x2, "y2": y2,
                        "latency_ms": started.elapsed().as_millis()
                    })),
                ).into_response(),
                Ok((c, _, err)) => (StatusCode::BAD_GATEWAY, Json(serde_json::json!({ "error": format!("adb swipe lỗi ({c}): {}", String::from_utf8_lossy(&err).trim()) }))).into_response(),
                Err(e) => (StatusCode::BAD_GATEWAY, Json(serde_json::json!({ "error": e }))).into_response(),
            }
        }
        "key" => {
            let key = req.keycode.unwrap_or_default().to_uppercase();
            let kc = format!("KEYCODE_{key}");
            match run_adb_raw(&state.adb_path, &["-s", &serial, "shell", "input", "keyevent", &kc], 8000).await {
                Ok((0, _, _)) => (
                    StatusCode::OK,
                    Json(serde_json::json!({
                        "ok": true, "engine": "rust-core", "action": "key", "keycode": key,
                        "latency_ms": started.elapsed().as_millis()
                    })),
                ).into_response(),
                Ok((c, _, err)) => (StatusCode::BAD_GATEWAY, Json(serde_json::json!({ "error": format!("adb key lỗi ({c}): {}", String::from_utf8_lossy(&err).trim()) }))).into_response(),
                Err(e) => (StatusCode::BAD_GATEWAY, Json(serde_json::json!({ "error": e }))).into_response(),
            }
        }
        "wake" => {
            match run_adb_raw(&state.adb_path, &["-s", &serial, "shell", "input", "keyevent", "KEYCODE_WAKEUP"], 6000).await {
                Ok((0, _, _)) => {
                    let _ = run_adb_raw(&state.adb_path, &["-s", &serial, "shell", "wm", "dismiss-keyguard"], 5000).await;
                    (
                        StatusCode::OK,
                        Json(serde_json::json!({
                            "ok": true, "engine": "rust-core", "action": "wake", "serial": serial,
                            "latency_ms": started.elapsed().as_millis()
                        })),
                    ).into_response()
                }
                Ok((c, _, err)) => (
                    StatusCode::BAD_GATEWAY,
                    Json(serde_json::json!({ "error": format!("KEYCODE_WAKEUP thất bại ({c}): {}", String::from_utf8_lossy(&err).trim()) })),
                ).into_response(),
                Err(e) => (StatusCode::BAD_GATEWAY, Json(serde_json::json!({ "error": e }))).into_response(),
            }
        }
        "text" => {
            let raw_text = req.text.unwrap_or_default();
            // Split multiline safely so CR/LF never enters adb shell input text
            let lines: Vec<&str> = raw_text.split('\n').map(|l| l.trim_end_matches('\r')).collect();
            for (idx, line) in lines.iter().enumerate() {
                if !line.is_empty() {
                    let escaped = escape_adb_single_line(&line.replace('\t', " "));
                    if !escaped.is_empty() {
                        match run_adb_raw(&state.adb_path, &["-s", &serial, "shell", "input", "text", &escaped], 10_000).await {
                            Ok((0, _, _)) => {}
                            Ok((c, _, err)) => {
                                return (StatusCode::BAD_GATEWAY, Json(serde_json::json!({ "error": format!("adb text lỗi ({c}): {}", String::from_utf8_lossy(&err).trim()) }))).into_response();
                            }
                            Err(e) => {
                                return (StatusCode::BAD_GATEWAY, Json(serde_json::json!({ "error": e }))).into_response();
                            }
                        }
                    }
                }
                if idx + 1 < lines.len() {
                    if let Err(e) = run_adb_raw(&state.adb_path, &["-s", &serial, "shell", "input", "keyevent", "KEYCODE_ENTER"], 5000).await {
                        return (StatusCode::BAD_GATEWAY, Json(serde_json::json!({ "error": e }))).into_response();
                    }
                }
            }
            if req.submit.unwrap_or(false) {
                let _ = run_adb_raw(&state.adb_path, &["-s", &serial, "shell", "input", "keyevent", "KEYCODE_ENTER"], 5000).await;
            }
            (
                StatusCode::OK,
                Json(serde_json::json!({
                    "ok": true, "engine": "rust-core", "action": "text", "length": raw_text.len(),
                    "lines": lines.len(),
                    "latency_ms": started.elapsed().as_millis()
                })),
            ).into_response()
        }
        _ => unreachable!(),
    }
}

async fn wireless_connect(
    State(state): State<AppState>,
    Json(req): Json<WirelessRequest>,
) -> impl IntoResponse {
    let addr = req.address.trim();
    if !is_valid_ipv4_port(addr) {
        return (
            StatusCode::BAD_REQUEST,
            Json(serde_json::json!({ "error": "Địa chỉ phải có dạng IP:Port (ví dụ 192.168.1.50:5555)." })),
        )
            .into_response();
    }
    let mode = req.mode.as_deref().unwrap_or("connect");
    if mode == "pair" {
        let code = req.code.as_deref().unwrap_or("").trim();
        if code.len() != 6 || !code.bytes().all(|b| b.is_ascii_digit()) {
            return (
                StatusCode::BAD_REQUEST,
                Json(serde_json::json!({ "error": "Mã ghép đôi không dây phải gồm đúng 6 chữ số." })),
            )
                .into_response();
        }
        match run_adb_raw(&state.adb_path, &["pair", addr, code], 15_000).await {
            Ok((0, out, _)) => (
                StatusCode::OK,
                Json(serde_json::json!({ "ok": true, "engine": "rust-core", "output": String::from_utf8_lossy(&out).trim() })),
            ).into_response(),
            Ok((_, out, err)) => (
                StatusCode::BAD_GATEWAY,
                Json(serde_json::json!({ "error": format!("{} {}", String::from_utf8_lossy(&out).trim(), String::from_utf8_lossy(&err).trim()).trim() })),
            ).into_response(),
            Err(e) => (StatusCode::BAD_GATEWAY, Json(serde_json::json!({ "error": e }))).into_response(),
        }
    } else {
        match run_adb_raw(&state.adb_path, &["connect", addr], 12_000).await {
            Ok((0, out, _)) => (
                StatusCode::OK,
                Json(serde_json::json!({ "ok": true, "engine": "rust-core", "output": String::from_utf8_lossy(&out).trim() })),
            ).into_response(),
            Ok((_, out, err)) => (
                StatusCode::BAD_GATEWAY,
                Json(serde_json::json!({ "error": format!("{} {}", String::from_utf8_lossy(&out).trim(), String::from_utf8_lossy(&err).trim()).trim() })),
            ).into_response(),
            Err(e) => (StatusCode::BAD_GATEWAY, Json(serde_json::json!({ "error": e }))).into_response(),
        }
    }
}

async fn screenshot(State(state): State<AppState>, Path(serial): Path<String>) -> impl IntoResponse {
    if !is_valid_serial(&serial) {
        return (StatusCode::BAD_REQUEST, Json(serde_json::json!({ "error": "Serial không hợp lệ." }))).into_response();
    }
    if let Err((status, msg)) = ensure_device_ready(&state.adb_path, &serial).await {
        return (status, Json(serde_json::json!({ "error": msg }))).into_response();
    }
    let _permit = state.concurrency_pool.acquire().await.ok();
    match run_adb_raw(&state.adb_path, &["-s", &serial, "exec-out", "screencap", "-p"], 8000).await {
        Ok((0, bytes, _)) if bytes.len() > 100 => (
            StatusCode::OK,
            [(header::CONTENT_TYPE, "image/png")],
            bytes,
        )
            .into_response(),
        Ok((code, _, stderr)) => (
            StatusCode::BAD_GATEWAY,
            Json(serde_json::json!({
                "error": format!("screencap exited {code}: {}", String::from_utf8_lossy(&stderr).trim())
            })),
        )
            .into_response(),
        Err(err) => (
            StatusCode::SERVICE_UNAVAILABLE,
            Json(serde_json::json!({ "error": err })),
        )
            .into_response(),
    }
}

async fn wake_device(State(state): State<AppState>, Path(serial): Path<String>) -> impl IntoResponse {
    if !is_valid_serial(&serial) {
        return (StatusCode::BAD_REQUEST, Json(serde_json::json!({ "error": "Serial không hợp lệ." }))).into_response();
    }
    if let Err((status, msg)) = ensure_device_ready(&state.adb_path, &serial).await {
        return (status, Json(serde_json::json!({ "error": msg }))).into_response();
    }
    let started = Instant::now();
    let _permit = state.concurrency_pool.acquire().await.ok();
    match run_adb_raw(&state.adb_path, &["-s", &serial, "shell", "input", "keyevent", "KEYCODE_WAKEUP"], 6000).await {
        Ok((0, _, _)) => {
            let _ = run_adb_raw(&state.adb_path, &["-s", &serial, "shell", "wm", "dismiss-keyguard"], 5000).await;
            (
                StatusCode::OK,
                Json(WakeResponse {
                    success: true,
                    serial,
                    woke: true,
                    latency_ms: started.elapsed().as_millis(),
                }),
            )
                .into_response()
        }
        Ok((c, _, err)) => (
            StatusCode::BAD_GATEWAY,
            Json(serde_json::json!({ "error": format!("KEYCODE_WAKEUP thất bại ({c}): {}", String::from_utf8_lossy(&err).trim()) })),
        )
            .into_response(),
        Err(e) => (StatusCode::BAD_GATEWAY, Json(serde_json::json!({ "error": e }))).into_response(),
    }
}

#[tokio::main]
async fn main() {
    let port: u16 = std::env::var("RUST_CORE_PORT")
        .ok()
        .and_then(|s| s.parse().ok())
        .unwrap_or(47821);
    let max_concurrent: usize = std::env::var("RUST_CORE_CONCURRENCY")
        .ok()
        .and_then(|s| s.parse().ok())
        .unwrap_or(16);

    let (bridge_token, saved_path) = generate_and_persist_token();
    let allowed_origins = resolve_allowed_origins();

    let state = AppState {
        adb_path: resolve_adb_path(),
        concurrency_pool: Arc::new(Semaphore::new(max_concurrent)),
        max_concurrent,
        bridge_token,
        allowed_origins: Arc::new(allowed_origins.clone()),
        size_cache: Arc::new(RwLock::new(HashMap::new())),
    };

    let app = Router::new()
        .route("/health", get(health))
        .route("/devices", get(list_devices))
        .route("/devices/{serial}/screenshot", get(screenshot))
        .route("/devices/{serial}/size", get(device_size))
        .route("/devices/{serial}/control", post(control_device))
        .route("/wireless", post(wireless_connect))
        .route("/screenshot/{serial}", get(screenshot))
        .route("/wake/{serial}", post(wake_device))
        .layer(middleware::from_fn_with_state(state.clone(), cors_and_auth_middleware))
        .with_state(state.clone());

    let addr = SocketAddr::from(([127, 0, 0, 1], port));
    println!("[phone-commander-core] Listening on http://{addr}");
    println!("[phone-commander-core] ADB binary: {}", state.adb_path.display());
    println!("[phone-commander-core] Max concurrent: {max_concurrent}");
    println!("[phone-commander-core] Allowed origins: {}", allowed_origins.join(", "));
    if let Some(fp) = saved_path {
        println!("[phone-commander-core] Auth token stored in: {}", fp.display());
    } else {
        println!("[phone-commander-core] Auth token loaded from PHONE_BRIDGE_TOKEN env.");
    }

    let listener = tokio::net::TcpListener::bind(addr).await.expect("bind failed");
    axum::serve(listener, app).await.expect("server failed");
}
