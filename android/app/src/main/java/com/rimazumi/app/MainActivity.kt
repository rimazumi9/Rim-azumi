package com.rimazumi.app

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.app.Dialog
import android.content.ActivityNotFoundException
import android.content.Intent
import android.graphics.Bitmap
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Message
import android.view.View
import android.view.ViewGroup
import android.webkit.CookieManager
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.TextView
import androidx.activity.OnBackPressedCallback
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.browser.customtabs.CustomTabsIntent
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.swiperefreshlayout.widget.SwipeRefreshLayout
import androidx.webkit.WebViewAssetLoader
import java.io.IOException

class MainActivity : AppCompatActivity() {

    companion object {
        const val LOCAL_HOST = "appassets.androidplatform.net"
        const val LOCAL_APP_URL = "https://$LOCAL_HOST/index.html"
    }

    private lateinit var rootContainer: View
    private lateinit var webView: WebView
    private lateinit var swipeRefresh: SwipeRefreshLayout
    private lateinit var progressBar: ProgressBar
    private lateinit var errorOverlay: LinearLayout
    private lateinit var errorTitle: TextView
    private lateinit var errorMessage: TextView
    private lateinit var retryButton: Button
    private lateinit var assetLoader: WebViewAssetLoader

    private var fileUploadCallback: ValueCallback<Array<Uri>>? = null
    private var lastLoadedUrl: String = LOCAL_APP_URL
    private var isPageReady = false
    private var oauthPopupDialog: Dialog? = null
    private var oauthPopupWebView: WebView? = null

    private val isRemoteBackendConfigured: Boolean
        get() = BuildConfig.API_BASE_URL.startsWith("https://")

    private val appEntryUrl: String
        get() = if (isRemoteBackendConfigured) BuildConfig.API_BASE_URL else LOCAL_APP_URL

    private val fileChooserLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        val callback = fileUploadCallback ?: return@registerForActivityResult
        fileUploadCallback = null

        val uris = if (result.resultCode == Activity.RESULT_OK && result.data != null) {
            val data = result.data!!
            when {
                data.clipData != null -> {
                    val clip = data.clipData!!
                    Array(clip.itemCount) { index -> clip.getItemAt(index).uri }
                }
                data.data != null -> arrayOf(data.data!!)
                else -> emptyArray()
            }
        } else {
            emptyArray()
        }
        callback.onReceiveValue(uris)
    }

    private val notificationPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { _ ->
        // Permission outcome is reflected naturally on the next notification event.
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        val splashScreen = installSplashScreen()
        enableEdgeToEdge()
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)

        splashScreen.setKeepOnScreenCondition { !isPageReady && savedInstanceState == null }

        rootContainer = findViewById(R.id.root_container)
        webView = findViewById(R.id.web_view)
        swipeRefresh = findViewById(R.id.swipe_refresh)
        progressBar = findViewById(R.id.progress_bar)
        errorOverlay = findViewById(R.id.error_overlay)
        errorTitle = findViewById(R.id.error_title)
        errorMessage = findViewById(R.id.error_message)
        retryButton = findViewById(R.id.retry_button)

        // Fallback safety so the splash screen never stalls on slow devices
        rootContainer.postDelayed({ isPageReady = true }, 2000L)

        applyWindowInsets()
        setupAssetLoader()
        configureWebView()
        setupSwipeRefresh()
        setupBackNavigation()

        retryButton.setOnClickListener {
            hideError()
            if (isLocalUrl(lastLoadedUrl) || CompatibilityHelper.isNetworkAvailable(this)) {
                webView.loadUrl(lastLoadedUrl)
            } else {
                // Fall back to the embedded offline app instead of stranding the user
                lastLoadedUrl = LOCAL_APP_URL
                webView.loadUrl(LOCAL_APP_URL)
            }
        }

        if (savedInstanceState != null) {
            webView.restoreState(savedInstanceState)
            isPageReady = true
        } else {
            val initialUrl = resolveIntentUrl(intent) ?: appEntryUrl
            lastLoadedUrl = initialUrl
            loadInitialPage(initialUrl)
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        val deepLinkUrl = resolveIntentUrl(intent) ?: return
        lastLoadedUrl = deepLinkUrl
        hideError()
        webView.loadUrl(deepLinkUrl)
    }

    private fun isLocalUrl(url: String?): Boolean {
        if (url.isNullOrBlank()) return false
        return Uri.parse(url).host?.equals(LOCAL_HOST, ignoreCase = true) == true
    }

    private fun resolveIntentUrl(intent: Intent?): String? {
        val data = intent?.data ?: return null
        if (data.scheme != BuildConfig.APP_SCHEME) return null
        return when (data.host) {
            "oauth-callback" -> appEntryUrl
            "post" -> {
                val postId = data.getQueryParameter("id")
                    ?: data.lastPathSegment
                    ?: return appEntryUrl
                "$appEntryUrl?post=${Uri.encode(postId)}"
            }
            else -> appEntryUrl
        }
    }

    private fun applyWindowInsets() {
        ViewCompat.setOnApplyWindowInsetsListener(rootContainer) { view, windowInsets ->
            val insets = windowInsets.getInsets(
                WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.ime()
            )
            view.setPadding(insets.left, insets.top, insets.right, insets.bottom)
            WindowInsetsCompat.CONSUMED
        }
    }

    private fun guessMimeType(path: String): Pair<String, String?> {
        return when (path.substringAfterLast('.', "").lowercase()) {
            "html", "htm" -> "text/html" to "UTF-8"
            "js", "mjs" -> "application/javascript" to "UTF-8"
            "css" -> "text/css" to "UTF-8"
            "json" -> "application/json" to "UTF-8"
            "svg" -> "image/svg+xml" to "UTF-8"
            "xml" -> "application/xml" to "UTF-8"
            "txt" -> "text/plain" to "UTF-8"
            "webp" -> "image/webp" to null
            "png" -> "image/png" to null
            "jpg", "jpeg" -> "image/jpeg" to null
            "gif" -> "image/gif" to null
            "ico" -> "image/x-icon" to null
            "woff2" -> "font/woff2" to null
            "woff" -> "font/woff" to null
            "ttf" -> "font/ttf" to null
            else -> "application/octet-stream" to null
        }
    }

    private fun setupAssetLoader() {
        val webAssetsHandler = WebViewAssetLoader.PathHandler { rawPath ->
            val clean = rawPath.trimStart('/').ifEmpty { "index.html" }
            if (clean.contains("..")) return@PathHandler null
            val candidate = "web/$clean"
            try {
                val (mime, encoding) = guessMimeType(clean)
                WebResourceResponse(mime, encoding, assets.open(candidate))
            } catch (_: IOException) {
                val leaf = clean.substringAfterLast('/')
                if (!leaf.contains('.')) {
                    try {
                        WebResourceResponse("text/html", "UTF-8", assets.open("web/index.html"))
                    } catch (_: IOException) {
                        null
                    }
                } else {
                    null
                }
            }
        }

        assetLoader = WebViewAssetLoader.Builder()
            .setDomain(LOCAL_HOST)
            .addPathHandler("/", webAssetsHandler)
            .build()
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun configureWebView() {
        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG)

        val settings = webView.settings
        settings.javaScriptEnabled = true
        settings.domStorageEnabled = true
        settings.databaseEnabled = true
        settings.allowFileAccess = false
        settings.allowContentAccess = true
        settings.javaScriptCanOpenWindowsAutomatically = true
        settings.setSupportMultipleWindows(true)
        settings.loadsImagesAutomatically = true
        settings.mediaPlaybackRequiresUserGesture = false
        settings.mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
        settings.cacheMode = WebSettings.LOAD_DEFAULT
        settings.useWideViewPort = true
        settings.loadWithOverviewMode = true
        settings.textZoom = 100
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            settings.safeBrowsingEnabled = true
        }

        val cookieManager = CookieManager.getInstance()
        cookieManager.setAcceptCookie(true)
        cookieManager.setAcceptThirdPartyCookies(webView, true)

        webView.overScrollMode = View.OVER_SCROLL_NEVER
        webView.isVerticalScrollBarEnabled = false
        webView.isHorizontalScrollBarEnabled = false

        val nativeBridge = RimAzumiNativeBridge(
            context = this,
            onRequestNotificationPermission = { maybeRequestNotifications() }
        )
        webView.addJavascriptInterface(nativeBridge, "RimAzumiNative")

        webView.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(
                view: WebView?,
                request: WebResourceRequest
            ): WebResourceResponse? {
                return assetLoader.shouldInterceptRequest(request.url)
            }

            override fun shouldOverrideUrlLoading(
                view: WebView?,
                request: WebResourceRequest
            ): Boolean {
                val uri = request.url ?: return false
                return handleNavigationUri(uri)
            }

            override fun onPageStarted(view: WebView?, url: String?, favicon: Bitmap?) {
                progressBar.visibility = View.VISIBLE
                if (!url.isNullOrBlank() && url.startsWith("https://")) {
                    lastLoadedUrl = url
                }
            }

            override fun onPageFinished(view: WebView?, url: String?) {
                progressBar.visibility = View.GONE
                swipeRefresh.isRefreshing = false
                isPageReady = true
                hideError()
                CookieManager.getInstance().flush()
            }

            override fun onReceivedHttpError(
                view: WebView?,
                request: WebResourceRequest,
                errorResponse: WebResourceResponse
            ) {
                if (!request.isForMainFrame) return
                // If an optional remote backend returned an HTTP error, seamlessly fall back to embedded assets
                if (!isLocalUrl(request.url?.toString())) {
                    lastLoadedUrl = LOCAL_APP_URL
                    view?.loadUrl(LOCAL_APP_URL)
                }
            }

            override fun onReceivedError(
                view: WebView?,
                request: WebResourceRequest,
                error: WebResourceError
            ) {
                if (!request.isForMainFrame) return
                // Always recover to the embedded web assets if a remote request fails
                if (!isLocalUrl(request.url?.toString())) {
                    lastLoadedUrl = LOCAL_APP_URL
                    view?.loadUrl(LOCAL_APP_URL)
                    return
                }
                isPageReady = true
                progressBar.visibility = View.GONE
                swipeRefresh.isRefreshing = false
                val description = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                    error.description?.toString()
                } else {
                    null
                }
                showError(
                    getString(R.string.offline_title),
                    description?.takeIf { it.isNotBlank() } ?: getString(R.string.offline_message)
                )
            }
        }

        webView.webChromeClient = object : WebChromeClient() {
            override fun onProgressChanged(view: WebView?, newProgress: Int) {
                progressBar.progress = newProgress
                progressBar.visibility = if (newProgress in 1..99) View.VISIBLE else View.GONE
            }

            override fun onShowFileChooser(
                webView: WebView?,
                filePathCallback: ValueCallback<Array<Uri>>?,
                fileChooserParams: FileChooserParams?
            ): Boolean {
                fileUploadCallback?.onReceiveValue(null)
                fileUploadCallback = filePathCallback

                val intent = try {
                    fileChooserParams?.createIntent()
                } catch (_: Exception) {
                    null
                } ?: Intent(Intent.ACTION_GET_CONTENT).apply {
                    addCategory(Intent.CATEGORY_OPENABLE)
                    type = "image/*"
                }

                if (intent.type.isNullOrBlank()) {
                    intent.type = "image/*"
                }

                return try {
                    fileChooserLauncher.launch(intent)
                    true
                } catch (_: ActivityNotFoundException) {
                    fileUploadCallback?.onReceiveValue(null)
                    fileUploadCallback = null
                    false
                }
            }

            @SuppressLint("SetJavaScriptEnabled")
            override fun onCreateWindow(
                view: WebView?,
                isDialog: Boolean,
                isUserGesture: Boolean,
                resultMsg: Message?
            ): Boolean {
                val transport = resultMsg?.obj as? WebView.WebViewTransport ?: return false
                val popup = WebView(this@MainActivity).apply {
                    layoutParams = ViewGroup.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT,
                        ViewGroup.LayoutParams.MATCH_PARENT
                    )
                    settings.javaScriptEnabled = true
                    settings.domStorageEnabled = true
                    settings.setSupportMultipleWindows(false)
                    settings.mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                        settings.safeBrowsingEnabled = true
                    }
                    CookieManager.getInstance().setAcceptThirdPartyCookies(this, true)
                }

                val dialog = Dialog(this@MainActivity, android.R.style.Theme_DeviceDefault_Light_NoActionBar).apply {
                    setContentView(popup)
                    setOnDismissListener {
                        popup.destroy()
                        oauthPopupWebView = null
                        oauthPopupDialog = null
                    }
                }

                popup.webChromeClient = object : WebChromeClient() {
                    override fun onCloseWindow(window: WebView?) {
                        dialog.dismiss()
                    }
                }

                popup.webViewClient = object : WebViewClient() {
                    override fun shouldOverrideUrlLoading(
                        popupView: WebView?,
                        request: WebResourceRequest
                    ): Boolean {
                        val uri = request.url ?: return false
                        if (uri.scheme == BuildConfig.APP_SCHEME) {
                            dialog.dismiss()
                            this@MainActivity.webView.loadUrl(appEntryUrl)
                            return true
                        }
                        if (uri.host?.equals("accounts.google.com", ignoreCase = true) == true) {
                            dialog.dismiss()
                            openExternalCustomTab(uri)
                            return true
                        }
                        return false
                    }
                }

                oauthPopupWebView = popup
                oauthPopupDialog = dialog
                dialog.show()

                transport.webView = popup
                resultMsg.sendToTarget()
                return true
            }
        }
    }

    private fun handleNavigationUri(uri: Uri): Boolean {
        val scheme = uri.scheme?.lowercase().orEmpty()
        if (scheme == "http" || scheme == "https") {
            if (CompatibilityHelper.isInternalOrigin(uri.host, BuildConfig.API_BASE_URL)) {
                return false
            }
            if (uri.host?.equals("accounts.google.com", ignoreCase = true) == true) {
                openExternalCustomTab(uri)
                return true
            }
            if (CompatibilityHelper.isOAuthHost(uri.host)) {
                return false
            }
            openExternalCustomTab(uri)
            return true
        }

        if (scheme == BuildConfig.APP_SCHEME) {
            resolveIntentUrl(Intent(Intent.ACTION_VIEW, uri))?.let { target ->
                webView.loadUrl(target)
            }
            return true
        }

        return try {
            startActivity(Intent(Intent.ACTION_VIEW, uri))
            true
        } catch (_: ActivityNotFoundException) {
            true
        }
    }

    private fun openExternalCustomTab(uri: Uri) {
        try {
            val customTabs = CustomTabsIntent.Builder()
                .setShowTitle(true)
                .build()
            customTabs.launchUrl(this, uri)
        } catch (_: Exception) {
            try {
                startActivity(Intent(Intent.ACTION_VIEW, uri))
            } catch (_: ActivityNotFoundException) {
                // No external browser available
            }
        }
    }

    private fun loadInitialPage(url: String) {
        if (isLocalUrl(url) || CompatibilityHelper.isNetworkAvailable(this)) {
            hideError()
            webView.loadUrl(url)
        } else {
            lastLoadedUrl = LOCAL_APP_URL
            hideError()
            webView.loadUrl(LOCAL_APP_URL)
        }
    }

    private fun setupSwipeRefresh() {
        swipeRefresh.setColorSchemeResources(R.color.rim_pink, R.color.rim_lavender, R.color.rim_sky)
        swipeRefresh.setOnChildScrollUpCallback { _, _ -> webView.scrollY > 0 }
        swipeRefresh.setOnRefreshListener {
            if (isLocalUrl(webView.url) || CompatibilityHelper.isNetworkAvailable(this)) {
                hideError()
                webView.reload()
            } else {
                swipeRefresh.isRefreshing = false
            }
        }
    }

    private fun setupBackNavigation() {
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (oauthPopupDialog?.isShowing == true) {
                    oauthPopupDialog?.dismiss()
                } else if (webView.canGoBack()) {
                    webView.goBack()
                } else {
                    isEnabled = false
                    onBackPressedDispatcher.onBackPressed()
                }
            }
        })
    }

    private fun maybeRequestNotifications() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
            CompatibilityHelper.needsNotificationPermission(this)
        ) {
            notificationPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
        }
    }

    private fun showError(title: String, message: String) {
        errorTitle.text = title
        errorMessage.text = message
        errorOverlay.visibility = View.VISIBLE
        webView.visibility = View.INVISIBLE
    }

    private fun hideError() {
        errorOverlay.visibility = View.GONE
        webView.visibility = View.VISIBLE
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        webView.saveState(outState)
    }

    override fun onPause() {
        super.onPause()
        CookieManager.getInstance().flush()
    }

    override fun onDestroy() {
        oauthPopupDialog?.dismiss()
        oauthPopupWebView?.destroy()
        fileUploadCallback?.onReceiveValue(null)
        webView.stopLoading()
        webView.destroy()
        super.onDestroy()
    }
}
