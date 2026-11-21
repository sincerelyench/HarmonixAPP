package app.harmonix.android

import android.content.Context
import app.harmonix.core.Product

class SessionStore(context: Context) {
    private val prefs = context.getSharedPreferences("harmonix", Context.MODE_PRIVATE)

    var token: String?
        get() = prefs.getString(KEY_TOKEN, null)
        set(value) = prefs.edit().putString(KEY_TOKEN, value).apply()

    var userId: Int
        get() = prefs.getInt(KEY_USER, 0)
        set(value) = prefs.edit().putInt(KEY_USER, value).apply()

    var demoCode: String
        get() = prefs.getString(KEY_DEMO, "101") ?: "101"
        set(value) = prefs.edit().putString(KEY_DEMO, value).apply()

    var introSeen: Boolean
        get() = prefs.getBoolean(KEY_INTRO, false)
        set(value) = prefs.edit().putBoolean(KEY_INTRO, value).apply()

    var baseUrl: String
        get() = prefs.getString(KEY_BASE, Product.DEFAULT_BASE_URL) ?: Product.DEFAULT_BASE_URL
        set(value) = prefs.edit().putString(KEY_BASE, value.trim().trimEnd('/')).apply()

    fun clearAuth() {
        prefs.edit().remove(KEY_TOKEN).remove(KEY_USER).apply()
    }

    private companion object {
        const val KEY_TOKEN = "access_token"
        const val KEY_USER = "user_id"
        const val KEY_DEMO = "demo_code"
        const val KEY_INTRO = "intro_seen"
        const val KEY_BASE = "api_base"
    }
}
