package app.phonecommander.companion

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.text.InputFilter
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.widget.Button
import android.widget.CheckBox
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch

class MainActivity : AppCompatActivity() {

    private val scope = CoroutineScope(Dispatchers.Main + SupervisorJob())
    private lateinit var store: SecureTokenStore
    private lateinit var client: RemoteControlClient

    private lateinit var accessibilityBadge: TextView
    private lateinit var pairCard: LinearLayout
    private lateinit var sessionCard: LinearLayout
    private lateinit var statusView: TextView
    private lateinit var sessionText: TextView
    private lateinit var btnAccessibility: Button
    private lateinit var permissionHint: TextView
    private lateinit var btnNotifications: Button
    private lateinit var btnAccept: Button
    private lateinit var btnReject: Button
    private lateinit var btnEndSession: Button
    private lateinit var btnUnpair: Button

    private var pollJob: Job? = null
    private var currentSession: RemoteSessionInfo? = null
    private var requester: String? = null
    private var responding = false
    private val notificationRequest = registerForActivityResult(ActivityResultContracts.RequestPermission()) {
        refreshUiMode()
    }

    private fun dp(v: Int): Int = TypedValue.applyDimension(
        TypedValue.COMPLEX_UNIT_DIP,
        v.toFloat(),
        resources.displayMetrics,
    ).toInt()

    private fun roundedBg(fillColor: Int, radiusDp: Int, strokeColor: Int = Color.TRANSPARENT, strokeDp: Int = 0): GradientDrawable {
        return GradientDrawable().apply {
            setColor(fillColor)
            cornerRadius = dp(radiusDp).toFloat()
            if (strokeDp > 0) setStroke(dp(strokeDp), strokeColor)
        }
    }

    private fun stylePrimaryButton(btn: Button, bgColor: Int = Color.parseColor("#0B0C0F"), fgColor: Int = Color.WHITE) {
        btn.apply {
            isAllCaps = false
            textSize = 15f
            typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
            setTextColor(fgColor)
            background = roundedBg(bgColor, 999)
            setPadding(dp(20), dp(14), dp(20), dp(14))
            minHeight = dp(50)
        }
    }

    private fun styleOutlineButton(btn: Button, fgColor: Int = Color.parseColor("#121317")) {
        btn.apply {
            isAllCaps = false
            textSize = 14f
            typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
            setTextColor(fgColor)
            background = roundedBg(Color.WHITE, 999, Color.parseColor("#E3E5E8"), 1)
            setPadding(dp(18), dp(12), dp(18), dp(12))
            minHeight = dp(46)
        }
    }

    private fun styleInput(input: EditText) {
        input.apply {
            textSize = 15f
            setTextColor(Color.parseColor("#121317"))
            setHintTextColor(Color.parseColor("#8C919B"))
            background = roundedBg(Color.parseColor("#F6F7F9"), 14, Color.parseColor("#E3E5E8"), 1)
            setPadding(dp(16), dp(14), dp(16), dp(14))
            minHeight = dp(50)
        }
    }

    private fun vSpace(heightDp: Int): View = View(this).apply {
        layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, dp(heightDp))
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        supportActionBar?.hide()
        store = SecureTokenStore(this)
        client = RemoteControlClient(store)

        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(Color.parseColor("#F6F7F9"))
            setPadding(dp(20), dp(36), dp(20), dp(28))
        }

        // Top brand bar
        val header = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            background = roundedBg(Color.WHITE, 999, Color.parseColor("#E3E5E8"), 1)
            setPadding(dp(14), dp(10), dp(16), dp(10))
        }
        val brandTitle = TextView(this).apply {
            text = "Phone Commander"
            textSize = 16f
            typeface = Typeface.create("sans-serif-medium", Typeface.BOLD)
            setTextColor(Color.parseColor("#121317"))
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
        }
        accessibilityBadge = TextView(this).apply {
            textSize = 12f
            typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
            setPadding(dp(10), dp(5), dp(10), dp(5))
        }
        header.addView(brandTitle)
        header.addView(accessibilityBadge)

        // Status message
        statusView = TextView(this).apply {
            textSize = 13f
            setTextColor(Color.parseColor("#5F6368"))
            visibility = View.GONE
            setPadding(dp(4), dp(8), dp(4), 0)
        }

        permissionHint = TextView(this).apply {
            textSize = 14f
            setTextColor(Color.parseColor("#333842"))
            setPadding(dp(4), dp(8), dp(4), dp(10))
        }
        btnAccessibility = Button(this).apply {
            text = "Mở cài đặt Trợ năng"
            styleOutlineButton(this, Color.parseColor("#0B0C0F"))
            setOnClickListener {
                AlertDialog.Builder(this@MainActivity)
                    .setTitle("Quyền điều khiển từ xa")
                    .setMessage("Trong phiên bạn đồng ý, Phone Commander dùng quyền Trợ năng để gửi ảnh màn hình cho kỹ thuật viên đã ghép và thực hiện các thao tác chạm, vuốt của họ. Bạn có thể dừng phiên từ thông báo bất cứ lúc nào.\n\nỞ Cài đặt Trợ năng, chọn Phone Commander Companion và bật dịch vụ.")
                    .setNegativeButton("Để sau", null)
                    .setPositiveButton("Đồng ý và mở Cài đặt") { _, _ ->
                        startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS))
                    }.show()
            }
        }
        btnNotifications = Button(this).apply {
            text = "Bật thông báo phiên"
            styleOutlineButton(this)
            setOnClickListener {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
                    checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED &&
                    !getPreferences(MODE_PRIVATE).getBoolean("asked_notifications", false)) {
                    getPreferences(MODE_PRIVATE).edit().putBoolean("asked_notifications", true).apply()
                    notificationRequest.launch(Manifest.permission.POST_NOTIFICATIONS)
                } else {
                    startActivity(Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, packageName))
                }
            }
        }

        // Pairing Card
        pairCard = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            background = roundedBg(Color.WHITE, 24, Color.parseColor("#E3E5E8"), 1)
            setPadding(dp(20), dp(22), dp(20), dp(22))
        }
        val pairHeading = TextView(this).apply {
            text = "Kết nối thiết bị"
            textSize = 20f
            typeface = Typeface.create("sans-serif-medium", Typeface.BOLD)
            setTextColor(Color.parseColor("#121317"))
        }
        val nameLabel = TextView(this).apply {
            text = "Tên điện thoại"
            textSize = 13f
            typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
            setTextColor(Color.parseColor("#121317"))
        }
        val nameInput = EditText(this).apply {
            hint = "VD: Galaxy S24"
            setText(store.deviceName ?: "${Build.MANUFACTURER} ${Build.MODEL}")
            filters = arrayOf(InputFilter.LengthFilter(120))
            styleInput(this)
        }
        val codeLabel = TextView(this).apply {
            text = "Mã ghép"
            textSize = 13f
            typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
            setTextColor(Color.parseColor("#121317"))
        }
        val codeInput = EditText(this).apply {
            hint = "Nhập mã 24 ký tự"
            isSingleLine = true
            styleInput(this)
        }
        val btnPair = Button(this).apply {
            text = "Kết nối"
            stylePrimaryButton(this)
            setOnClickListener {
                val name = nameInput.text.toString().trim().ifEmpty { "${Build.MANUFACTURER} ${Build.MODEL}" }
                val code = codeInput.text.toString().trim()
                if (!Regex("^[0-9a-fA-F]{24}$").matches(code)) {
                    showStatus("Dán riêng mã ghép 24 ký tự kỹ thuật viên đã gửi.", isError = true)
                    return@setOnClickListener
                }
                isEnabled = false
                showStatus("Đang kết nối…", isError = false)
                scope.launch {
                    val res = client.pairDevice(code, name, supportsControl())
                    isEnabled = true
                    res.fold(
                        onSuccess = {
                            codeInput.setText("")
                            showStatus("Đã ghép điện thoại.", isError = false)
                            refreshUiMode()
                            startPolling()
                        },
                        onFailure = { showStatus(it.message ?: "Không thể kết nối.", isError = true) },
                    )
                }
            }
        }
        pairCard.addView(pairHeading)
        pairCard.addView(vSpace(16))
        pairCard.addView(nameLabel)
        pairCard.addView(vSpace(6))
        pairCard.addView(nameInput)
        pairCard.addView(vSpace(14))
        pairCard.addView(codeLabel)
        pairCard.addView(vSpace(6))
        pairCard.addView(codeInput)
        pairCard.addView(vSpace(18))
        pairCard.addView(btnPair)

        // Session Card (shown when paired)
        sessionCard = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            background = roundedBg(Color.WHITE, 24, Color.parseColor("#E3E5E8"), 1)
            setPadding(dp(20), dp(22), dp(20), dp(22))
            visibility = View.GONE
        }
        sessionText = TextView(this).apply {
            textSize = 16f
            typeface = Typeface.create("sans-serif-medium", Typeface.BOLD)
            setTextColor(Color.parseColor("#121317"))
        }
        btnAccept = Button(this).apply {
            text = "Cho phép phiên này"
            stylePrimaryButton(this, Color.parseColor("#12A150"), Color.WHITE)
            visibility = View.GONE
            setOnClickListener {
                val sid = currentSession?.id ?: return@setOnClickListener
                if (store.controlPaired) {
                    if (!permissionsReady()) {
                        showStatus("Hãy bật Trợ năng và thông báo phiên trước.", true)
                        return@setOnClickListener
                    }
                    val agent = CheckBox(this@MainActivity).apply {
                        text = "Cho phép gửi ảnh màn hình tới Google Gemini để Agent đề xuất thao tác trong phiên này"
                        setPadding(dp(20), dp(8), dp(20), dp(8))
                    }
                    AlertDialog.Builder(this@MainActivity)
                        .setTitle("Cho phép xem và điều khiển?")
                        .setMessage("${requester ?: "Kỹ thuật viên đã ghép"} sẽ nhận ảnh màn hình và có thể chạm, vuốt. Hãy đóng nội dung riêng tư trước khi bắt đầu. Phiên tối đa 15 phút. Bạn có thể dừng ngay từ thông báo.")
                        .setView(agent)
                        .setNegativeButton("Quay lại", null)
                        .setPositiveButton("Cho phép") { _, _ -> respond(sid, true, agent.isChecked) }
                        .show()
                } else {
                    respond(sid, true)
                }
            }
        }
        btnReject = Button(this).apply {
            text = "Từ chối"
            styleOutlineButton(this, Color.parseColor("#121317"))
            visibility = View.GONE
            setOnClickListener {
                val sid = currentSession?.id ?: return@setOnClickListener
                respond(sid, false)
            }
        }
        btnEndSession = Button(this).apply {
            text = "Dừng phiên"
            stylePrimaryButton(this, Color.parseColor("#C5221F"), Color.WHITE)
            visibility = View.GONE
            setOnClickListener {
                val sid = currentSession?.id ?: return@setOnClickListener
                val service = RemoteControlAccessibilityService.instance
                if (service?.isControlling(sid) == true) {
                    service.stopSession()
                    updateSessionUi(currentSession, true)
                    return@setOnClickListener
                }
                scope.launch {
                    client.endSession(sid).onFailure { showStatus("Chưa báo được máy chủ. Hãy thử dừng lại.", true) }
                    refreshNow()
                }
            }
        }
        btnUnpair = Button(this).apply {
            text = "Hủy ghép"
            styleOutlineButton(this, Color.parseColor("#5F6368"))
            setOnClickListener {
                RemoteControlAccessibilityService.instance?.stopSession()
                scope.launch {
                    client.unpairDevice()
                    stopPolling()
                    updateSessionUi(null, false)
                    refreshUiMode()
                }
            }
        }
        sessionCard.addView(sessionText)
        sessionCard.addView(vSpace(16))
        sessionCard.addView(btnAccept)
        sessionCard.addView(vSpace(10))
        sessionCard.addView(btnReject)
        sessionCard.addView(btnEndSession)
        sessionCard.addView(vSpace(14))
        sessionCard.addView(btnUnpair)

        root.addView(header)
        root.addView(vSpace(14))
        root.addView(permissionHint)
        root.addView(btnAccessibility)
        root.addView(btnNotifications)
        root.addView(vSpace(14))
        root.addView(pairCard)
        root.addView(sessionCard)
        root.addView(statusView)

        setContentView(ScrollView(this).apply {
            isFillViewport = true
            setBackgroundColor(Color.parseColor("#F6F7F9"))
            addView(root)
        })
    }

    private fun showStatus(message: String, isError: Boolean) {
        if (message.isBlank()) {
            statusView.visibility = View.GONE
        } else {
            statusView.visibility = View.VISIBLE
            statusView.text = message
            statusView.setTextColor(if (isError) Color.parseColor("#C5221F") else Color.parseColor("#5F6368"))
        }
    }

    private fun refreshUiMode() {
        val paired = store.deviceToken != null
        pairCard.visibility = if (paired) View.GONE else View.VISIBLE
        sessionCard.visibility = if (paired) View.VISIBLE else View.GONE
        val control = paired && store.controlPaired && supportsControl()
        val service = RemoteControlAccessibilityService.isEnabled()
        val notices = RemoteControlAccessibilityService.notificationsReady(this)
        btnAccessibility.visibility = if (control && !service) View.VISIBLE else View.GONE
        btnNotifications.visibility = if (control && !notices) View.VISIBLE else View.GONE
        permissionHint.text = when {
            control && (!service || !notices) -> "Bật Trợ năng để nhận thao tác. Bật thông báo để luôn có nút Dừng phiên."
            paired && supportsControl() && !control -> "Bạn đang dùng ghép cũ. Bấm Hủy ghép và nhập mã mới để bật điều khiển."
            hasAccessibilityComponent() && !supportsControl() -> "Chế độ chạm, vuốt cần Android 11 trở lên."
            else -> ""
        }
        permissionHint.visibility = if (permissionHint.text.isNotEmpty()) View.VISIBLE else View.GONE
        accessibilityBadge.text = when {
            !paired -> "Chưa ghép"
            !control -> "Chỉ ghép"
            permissionsReady() -> "Sẵn sàng"
            else -> "Chưa cấp quyền"
        }
        val ready = control && permissionsReady()
        accessibilityBadge.setTextColor(Color.parseColor(if (ready) "#146C43" else "#8E460E"))
        accessibilityBadge.background = roundedBg(Color.parseColor(if (ready) "#E8F7EE" else "#FEF3C7"), 999)
    }

    private fun hasAccessibilityComponent(): Boolean {
        return try {
            packageManager.getServiceInfo(
                android.content.ComponentName(this, RemoteControlAccessibilityService::class.java),
                0,
            )
            true
        } catch (_: Exception) {
            false
        }
    }

    private fun supportsControl() = Build.VERSION.SDK_INT >= Build.VERSION_CODES.R && hasAccessibilityComponent()

    private fun permissionsReady() = RemoteControlAccessibilityService.isEnabled() &&
        RemoteControlAccessibilityService.notificationsReady(this)

    override fun onResume() {
        super.onResume()
        refreshUiMode()
        if (store.deviceToken != null) startPolling()
    }

    override fun onStop() {
        stopPolling()
        super.onStop()
    }

    override fun onDestroy() {
        stopPolling()
        scope.cancel()
        super.onDestroy()
    }

    private fun startPolling() {
        if (pollJob?.isActive == true) return
        pollJob = scope.launch {
            var backoffMs = 4000L
            while (isActive && store.deviceToken != null) {
                val ok = refreshNow()
                backoffMs = if (ok) 4000L else (backoffMs * 2).coerceAtMost(30_000L)
                delay(backoffMs)
            }
        }
    }

    private fun stopPolling() {
        pollJob?.cancel()
        pollJob = null
    }

    private suspend fun refreshNow(): Boolean {
        val result = client.fetchDeviceView()
        refreshUiMode()
        return result.fold(
            onSuccess = { view ->
                requester = view.requester
                updateSessionUi(view.session, view.paired)
                true
            },
            onFailure = {
                if (currentSession?.state != "ACCEPTED") sessionText.text = "Đang kết nối lại…"
                false
            },
        )
    }

    private fun respond(id: String, accept: Boolean, allowAgent: Boolean = false) {
        if (responding || currentSession?.id != id || currentSession?.state != "REQUESTED") return
        responding = true
        btnAccept.isEnabled = false
        btnReject.isEnabled = false
        scope.launch {
            client.respondToSession(id, accept, allowAgent).fold(
                onSuccess = {
                    if (accept && store.controlPaired && RemoteControlAccessibilityService.instance?.startSession(id) != true) {
                        client.endSession(id)
                        showStatus("Quyền điều khiển chưa sẵn sàng. Hãy kiểm tra Cài đặt rồi yêu cầu phiên mới.", true)
                    } else showStatus("", false)
                },
                onFailure = { showStatus(it.message ?: "Chưa lưu được lựa chọn.", true) },
            )
            responding = false
            btnAccept.isEnabled = true
            btnReject.isEnabled = true
            refreshNow()
        }
    }

    private fun updateSessionUi(session: RemoteSessionInfo?, paired: Boolean) {
        currentSession = session
        if (!paired) {
            refreshUiMode()
            return
        }
        when (session?.state) {
            "REQUESTED" -> {
                sessionText.text = "${requester ?: "Kỹ thuật viên đã ghép"} muốn hỗ trợ"
                btnAccept.visibility = View.VISIBLE
                btnReject.visibility = View.VISIBLE
                btnEndSession.visibility = View.GONE
            }
            "ACCEPTED" -> {
                sessionText.text = when {
                    !store.controlPaired -> "Đã đồng ý phiên hỗ trợ"
                    RemoteControlAccessibilityService.instance?.isControlling(session.id) == true ->
                        "Đang hỗ trợ. Mở ứng dụng bạn muốn kỹ thuật viên thao tác."
                    else -> "Điều khiển đã dừng trên máy này. Có thể đóng phiên dưới đây."
                }
                btnAccept.visibility = View.GONE
                btnReject.visibility = View.GONE
                btnEndSession.visibility = View.VISIBLE
            }
            else -> {
                sessionText.text = "Đang chờ yêu cầu…"
                btnAccept.visibility = View.GONE
                btnReject.visibility = View.GONE
                btnEndSession.visibility = View.GONE
            }
        }
    }
}
