package app.phonecommander.companion

import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject
import java.util.concurrent.TimeUnit

data class RemoteSessionInfo(val id: String, val state: String, val expiresAt: String)
data class DeviceViewState(
    val paired: Boolean,
    val displayName: String?,
    val requester: String?,
    val session: RemoteSessionInfo?,
)

class RemoteApiException(val status: Int, message: String) : Exception(message)

class RemoteControlClient(private val store: SecureTokenStore) {
    private val http = OkHttpClient.Builder()
        .callTimeout(7, TimeUnit.SECONDS)
        .followRedirects(false)
        .followSslRedirects(false)
        .retryOnConnectionFailure(false)
        .build()
    private val jsonType = "application/json; charset=utf-8".toMediaType()

    private suspend fun <T> request(payload: JSONObject? = null, parse: (JSONObject) -> T): Result<T> =
        withContext(Dispatchers.IO) {
            try {
                val builder = Request.Builder()
                    .url("${BuildConfig.COMPANION_ORIGIN}/api/remote-access?view=device")
                    .header("X-Native-Companion", "android-v1")
                store.deviceToken?.let { builder.header("Authorization", "Bearer $it") }
                if (payload != null) builder.post(payload.toString().toRequestBody(jsonType))
                http.newCall(builder.build()).execute().use { response ->
                    val body = response.body?.string().orEmpty()
                    val data = runCatching { JSONObject(body) }.getOrNull()
                    if (!response.isSuccessful) {
                        throw RemoteApiException(response.code,
                            data?.optString("error").orEmpty().ifBlank { "Máy chủ trả HTTP ${response.code}." })
                    }
                    Result.success(parse(checkNotNull(data) { "Phản hồi máy chủ chưa hợp lệ." }))
                }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (error: Exception) {
                Result.failure(error)
            }
        }

    suspend fun pairDevice(code: String, name: String, control: Boolean): Result<Unit> {
        val body = JSONObject().put("type", "pair").put("code", code.lowercase())
            .put("name", name).put("platform", "ANDROID")
        if (control) body.put("androidControl", true)
        return request(body) { data ->
            val token = data.optString("deviceToken")
            require(Regex("^[A-Za-z0-9_-]{43}$").matches(token)) { "Máy chủ chưa cấp mã kết nối cho điện thoại." }
            store.deviceToken = token
            store.deviceName = name
            store.controlPaired = control
        }
    }

    suspend fun fetchDeviceView(): Result<DeviceViewState> = request { data ->
        val device = data.optJSONObject("device")
        if (device == null) store.clearPairing()
        DeviceViewState(
            device != null, device?.optString("display_name"), device?.optString("requester"),
            data.optJSONObject("session")?.let {
                RemoteSessionInfo(it.getString("id"), it.getString("state"), it.getString("expires_at"))
            },
        )
    }

    suspend fun respondToSession(id: String, accept: Boolean, allowAgent: Boolean = false): Result<Unit> {
        val body = sessionBody("respond", id).put("decision", if (accept) "ACCEPTED" else "REJECTED")
        if (accept && allowAgent) body.put("androidAgent", true)
        return request(body) {}
    }

    suspend fun endSession(id: String): Result<Unit> = request(sessionBody("end", id).put("side", "device")) {}

    suspend fun unpairDevice(): Result<Unit> {
        val result = request(JSONObject().put("type", "unpair")) {}
        store.clearPairing()
        return result
    }

    suspend fun poll(id: String): Result<JSONObject?> =
        request(sessionBody("android-poll", id)) { it.optJSONObject("command") }

    suspend fun finish(id: String, commandId: String, performed: Boolean, jpeg: String?): Result<Unit> =
        request(sessionBody("android-finish", id).put("commandId", commandId)
            .put("performed", performed).put("jpeg", jpeg ?: JSONObject.NULL)) {}

    private fun sessionBody(type: String, id: String) = JSONObject().put("type", type).put("sessionId", id)
}
