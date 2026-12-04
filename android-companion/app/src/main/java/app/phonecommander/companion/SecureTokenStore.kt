package app.phonecommander.companion

import android.content.Context
import android.content.SharedPreferences
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey

/**
 * EncryptedSharedPreferences store for pairing credentials.
 */
class SecureTokenStore(context: Context) {
    private val prefs: SharedPreferences by lazy {
        val masterKey = MasterKey.Builder(context)
            .setKeyScheme(MasterKey.KeyScheme.AES256_GCM)
            .build()
        EncryptedSharedPreferences.create(
            context,
            "pc_companion_secure_prefs",
            masterKey,
            EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
            EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM,
        )
    }

    var deviceToken: String?
        get() = prefs.getString("device_token", null)
        set(value) {
            if (value == null) prefs.edit().remove("device_token").apply()
            else prefs.edit().putString("device_token", value).apply()
        }

    var deviceName: String?
        get() = prefs.getString("device_name", null)
        set(value) { prefs.edit().putString("device_name", value).apply() }

    var controlPaired: Boolean
        get() = prefs.getBoolean("control_paired", false)
        set(value) { prefs.edit().putBoolean("control_paired", value).apply() }

    fun clearPairing() {
        prefs.edit().remove("device_token").remove("device_name").remove("control_paired").apply()
    }
}
