package com.rimazumi.app

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.webkit.JavascriptInterface

/**
 * Native bridge exposed to the RIM AZUMI web app as window.RimAzumiNative.
 */
class RimAzumiNativeBridge(
    private val context: Context,
    private val onRequestNotificationPermission: () -> Unit
) {
    private val mainHandler = Handler(Looper.getMainLooper())

    @JavascriptInterface
    fun shareText(title: String?, text: String?) {
        val safeText = text?.trim().orEmpty()
        if (safeText.isEmpty()) return
        val safeTitle = title?.trim().orEmpty().ifEmpty { context.getString(R.string.app_name) }
        mainHandler.post {
            val intent = Intent(Intent.ACTION_SEND).apply {
                type = "text/plain"
                putExtra(Intent.EXTRA_SUBJECT, safeTitle)
                putExtra(Intent.EXTRA_TEXT, "$safeTitle\n$safeText")
            }
            val chooser = Intent.createChooser(intent, context.getString(R.string.share_via)).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            context.startActivity(chooser)
        }
    }

    @JavascriptInterface
    fun copyText(text: String?) {
        val safeText = text ?: return
        mainHandler.post {
            val clipboard = context.getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager
                ?: return@post
            clipboard.setPrimaryClip(ClipData.newPlainText("RIM AZUMI", safeText))
        }
    }

    @JavascriptInterface
    fun requestNotificationPermission() {
        mainHandler.post { onRequestNotificationPermission() }
    }

    @JavascriptInterface
    fun getAppVersion(): String = BuildConfig.VERSION_NAME

    @JavascriptInterface
    fun getAndroidApiLevel(): Int = Build.VERSION.SDK_INT
}
