#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::process::Command;

fn spawn_rust_core_sidecar() {
    let exe = std::env::current_exe()
        .ok()
        .and_then(|p| p.parent().map(|dir| dir.join("phone-commander-core.exe")));
    if let Some(core_path) = exe {
        if core_path.exists() {
            let mut cmd = Command::new(core_path);
            #[cfg(windows)]
            {
                use std::os::windows::process::CommandExt;
                cmd.creation_flags(0x0800_0000);
            }
            let _ = cmd.spawn();
        }
    }
}

fn main() {
    spawn_rust_core_sidecar();
    tauri::Builder::default()
        .run(tauri::generate_context!())
        .expect("error while running Phone Commander Tauri shell");
}
