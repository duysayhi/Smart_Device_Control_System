package app.phonecommander.companion

import android.accessibilityservice.AccessibilityService
import android.accessibilityservice.GestureDescription
import android.app.KeyguardManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Path
import android.hardware.display.DisplayManager
import android.os.Build
import android.os.PowerManager
import android.os.SystemClock
import android.util.Base64
import android.view.Display
import android.view.accessibility.AccessibilityEvent
import androidx.annotation.RequiresApi
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import kotlinx.coroutines.withTimeoutOrNull
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import kotlin.math.max
import kotlin.math.roundToInt

class RemoteControlAccessibilityService : AccessibilityService() {
    companion object {
        private const val CHANNEL = "active_support"
        private const val NOTIFICATION_ID = 12
        private const val SESSION_MS = 15 * 60 * 1_000L
        private const val FRAME_MS = 30_000L
        var instance: RemoteControlAccessibilityService? = null
            private set

        fun isEnabled() = instance != null
        fun notificationsReady(context: Context): Boolean {
            val manager = context.getSystemService(NotificationManager::class.java)
            return manager.areNotificationsEnabled() &&
                manager.getNotificationChannel(CHANNEL)?.importance != NotificationManager.IMPORTANCE_NONE
        }
    }

    private data class Frame(val id: String, val width: Int, val height: Int, val rotation: Int, val time: Long, val jpeg: String)
    private val scope = CoroutineScope(Dispatchers.Main.immediate + SupervisorJob())
    private val client by lazy { RemoteControlClient(SecureTokenStore(applicationContext)) }
    private var polling: Job? = null
    private var activeId: String? = null
    private var lastFrame: Frame? = null

    override fun onServiceConnected() {
        super.onServiceConnected()
        getSystemService(NotificationManager::class.java).createNotificationChannel(
            NotificationChannel(CHANNEL, "Phiên hỗ trợ đang chạy", NotificationManager.IMPORTANCE_HIGH),
        )
        instance = this
    }

    override fun onAccessibilityEvent(event: AccessibilityEvent?) = Unit
    override fun onInterrupt() { stopSession() }

    override fun onDestroy() {
        if (instance === this) instance = null
        clearSession()
        scope.cancel()
        super.onDestroy()
    }

    fun isControlling(id: String) = activeId == id

    fun startSession(id: String): Boolean {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R || activeId != null ||
            !screenAvailable() || !notificationsReady(this)) return false
        val stop = PendingIntent.getBroadcast(this, 0, Intent(this, StopControlReceiver::class.java),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        val open = PendingIntent.getActivity(this, 0, Intent(this, MainActivity::class.java),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        val notice = Notification.Builder(this, CHANNEL)
            .setSmallIcon(android.R.drawable.ic_menu_view)
            .setContentTitle("Phone Commander đang hỗ trợ")
            .setContentText("Kỹ thuật viên có thể xem ảnh và chạm, vuốt.")
            .setOnlyAlertOnce(true)
            .setOngoing(true)
            .setContentIntent(open)
            .addAction(Notification.Action.Builder(null, "Dừng phiên", stop).build())
            .build()
        getSystemService(NotificationManager::class.java).notify(NOTIFICATION_ID, notice)
        activeId = id
        val deadline = SystemClock.elapsedRealtime() + SESSION_MS
        polling = scope.launch {
            var failures = 0
            while (isActive && activeId == id && SystemClock.elapsedRealtime() < deadline) {
                if (!screenAvailable() || !notificationsReady(this@RemoteControlAccessibilityService)) break
                val result = client.poll(id)
                if (!isActive || activeId != id) return@launch
                val error = result.exceptionOrNull()
                if (error != null) {
                    if (error is RemoteApiException && error.status in listOf(401, 403, 409)) break
                    failures++
                    if (failures >= 2) break
                } else {
                    failures = 0
                    result.getOrNull()?.let { execute(id, it) }
                }
                delay(1_100)
            }
            if (activeId == id) stopSession()
        }
        return true
    }

    fun stopSession() {
        val id = activeId ?: return
        clearSession()
        scope.launch { client.endSession(id) }
    }

    private fun clearSession() {
        activeId = null
        lastFrame = null
        polling?.cancel()
        polling = null
        getSystemService(NotificationManager::class.java).cancel(NOTIFICATION_ID)
    }

    private fun screenAvailable(): Boolean =
        getSystemService(PowerManager::class.java).isInteractive &&
            !getSystemService(KeyguardManager::class.java).isKeyguardLocked

    @Suppress("DEPRECATION")
    private fun rotation(): Int? =
        getSystemService(DisplayManager::class.java).getDisplay(Display.DEFAULT_DISPLAY)?.rotation

    @RequiresApi(Build.VERSION_CODES.R)
    private suspend fun execute(id: String, command: JSONObject) {
        val commandId = command.optString("commandId")
        if (!Regex("^[0-9a-f-]{36}$").matches(commandId) || activeId != id || !screenAvailable()) return
        val action = command.optString("action")
        val frame = lastFrame
        lastFrame = null
        val performed = when (action) {
            "snapshot" -> true
            "tap", "swipe" -> frame != null && command.optString("frameId") == frame.id &&
                frame.rotation == rotation() && SystemClock.elapsedRealtime() - frame.time < FRAME_MS &&
                dispatch(command, action, frame)
            else -> false
        }
        if (action != "snapshot") delay(320)
        if (activeId != id || !screenAvailable()) return
        val nextFrame = capture(commandId)
        if (activeId != id || !screenAvailable()) return
        val result = client.finish(id, commandId, performed && (action != "snapshot" || nextFrame != null), nextFrame?.jpeg)
        if (activeId == id && result.isSuccess) lastFrame = nextFrame
    }

    private suspend fun dispatch(command: JSONObject, action: String, frame: Frame): Boolean {
        fun point(x: String, y: String): Pair<Float, Float>? {
            val xPct = command.optDouble(x, Double.NaN)
            val yPct = command.optDouble(y, Double.NaN)
            if (xPct !in 0.0..1.0 || yPct !in 0.0..1.0) return null
            return (xPct * (frame.width - 1)).toFloat() to (yPct * (frame.height - 1)).toFloat()
        }
        val swipe = action == "swipe"
        val start = (if (swipe) point("x1Pct", "y1Pct") else point("xPct", "yPct")) ?: return false
        val end = if (swipe) point("x2Pct", "y2Pct") ?: return false else null
        val path = Path().apply {
            moveTo(start.first, start.second)
            end?.let { lineTo(it.first, it.second) }
        }
        val stroke = GestureDescription.StrokeDescription(path, 0, if (swipe) 300 else 45)
        val result = CompletableDeferred<Boolean>()
        val dispatched = dispatchGesture(GestureDescription.Builder().addStroke(stroke).build(), object : GestureResultCallback() {
            override fun onCompleted(gestureDescription: GestureDescription?) { result.complete(true) }
            override fun onCancelled(gestureDescription: GestureDescription?) { result.complete(false) }
        }, null)
        return dispatched && (withTimeoutOrNull(1_800) { result.await() } ?: false)
    }

    @Suppress("DEPRECATION")
    @RequiresApi(Build.VERSION_CODES.R)
    private suspend fun capture(id: String): Frame? {
        val displayRotation = rotation() ?: return null
        val capturedAt = SystemClock.elapsedRealtime()
        val result = CompletableDeferred<Frame?>()
        val job = kotlinx.coroutines.currentCoroutineContext()[Job]
        try {
            takeScreenshot(Display.DEFAULT_DISPLAY, mainExecutor, object : TakeScreenshotCallback {
                override fun onFailure(errorCode: Int) { result.complete(null) }
                override fun onSuccess(screenshot: ScreenshotResult) {
                    val buffer = screenshot.hardwareBuffer
                    // Ignore a late frame if the user stopped before Android returned it.
                    if (job?.isActive != true || !result.isActive) {
                        buffer.close()
                        return
                    }
                    scope.launch {
                        val frame = buffer.use {
                            withContext(Dispatchers.Default) {
                                runCatching {
                                    val source = Bitmap.wrapHardwareBuffer(it, screenshot.colorSpace) ?: return@runCatching null
                                    val width = source.width
                                    val height = source.height
                                    val software = source.copy(Bitmap.Config.ARGB_8888, false)
                                    source.recycle()
                                    val scale = (720.0 / max(width, height)).coerceAtMost(1.0)
                                    val scaled = Bitmap.createScaledBitmap(software, (width * scale).roundToInt().coerceAtLeast(1),
                                        (height * scale).roundToInt().coerceAtLeast(1), true)
                                    val output = ByteArrayOutputStream()
                                    scaled.compress(Bitmap.CompressFormat.JPEG, 65, output)
                                    if (scaled !== software) scaled.recycle()
                                    software.recycle()
                                    if (output.size() > 150_000) return@runCatching null
                                    Frame(id, width, height, displayRotation, capturedAt,
                                        Base64.encodeToString(output.toByteArray(), Base64.NO_WRAP))
                                }.getOrNull()
                            }
                        }
                        result.complete(frame)
                    }
                }
            })
        } catch (_: SecurityException) {
            return null
        }
        val frame = withTimeoutOrNull(2_500) { result.await() }
        result.cancel()
        return frame?.takeIf { it.rotation == rotation() }
    }
}

class StopControlReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        RemoteControlAccessibilityService.instance?.stopSession()
    }
}
