package com.lyingcastle.app

import android.annotation.SuppressLint
import android.app.UiModeManager
import android.content.Context
import android.content.pm.PackageManager
import android.content.res.Configuration
import android.graphics.Color
import android.os.Build
import android.os.Bundle
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import android.view.InputDevice
import android.view.KeyEvent
import android.view.MotionEvent
import android.view.View
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import kotlin.math.abs

class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private var lastAxisX = 0f
    private var lastAxisY = 0f
    private var lastHatX = 0f
    private var lastHatY = 0f
    private var gamepadSeen = false

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        hideSystemUI()

        webView = WebView(this).apply {
            setBackgroundColor(Color.parseColor("#0E0B14"))
            isVerticalScrollBarEnabled = false
            isHorizontalScrollBarEnabled = false
            overScrollMode = View.OVER_SCROLL_NEVER
            isFocusable = true
            isFocusableInTouchMode = true
            isLongClickable = false
            setOnLongClickListener { true }

            settings.apply {
                javaScriptEnabled = true
                domStorageEnabled = true
                databaseEnabled = true
                mediaPlaybackRequiresUserGesture = false
                allowFileAccess = true
                allowContentAccess = false
                loadWithOverviewMode = true
                useWideViewPort = true
                setSupportZoom(false)
                builtInZoomControls = false
                displayZoomControls = false
                cacheMode = WebSettings.LOAD_DEFAULT
                textZoom = 100
                @Suppress("DEPRECATION")
                allowFileAccessFromFileURLs = true
                @Suppress("DEPRECATION")
                allowUniversalAccessFromFileURLs = false
            }

            addJavascriptInterface(GameBridge(), "AndroidBridge")

            webChromeClient = WebChromeClient()
            webViewClient = object : WebViewClient() {
                override fun onPageFinished(view: WebView?, url: String?) {
                    super.onPageFinished(view, url)
                    val isTv = isTelevisionDevice()
                    val hasGamepad = gamepadSeen || hasConnectedGamepad()
                    evalJs("window.__ANDROID_DEVICE__ && window.__ANDROID_DEVICE__({isTV:$isTv,hasGamepad:$hasGamepad});")
                }
            }
        }

        setContentView(webView)
        webView.loadUrl("file:///android_asset/index.html")
        webView.requestFocus()
    }

    private fun hideSystemUI() {
        WindowCompat.setDecorFitsSystemWindows(window, false)
        val controller = WindowInsetsControllerCompat(window, window.decorView)
        controller.systemBarsBehavior =
            WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
        controller.hide(WindowInsetsCompat.Type.systemBars())
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus) {
            hideSystemUI()
        }
    }

    override fun onResume() {
        super.onResume()
        hideSystemUI()
        webView.onResume()
        webView.resumeTimers()
        evalJs("window.__APP_LIFECYCLE__ && window.__APP_LIFECYCLE__('resume');")
    }

    override fun onPause() {
        evalJs("window.__APP_LIFECYCLE__ && window.__APP_LIFECYCLE__('pause');")
        webView.onPause()
        webView.pauseTimers()
        super.onPause()
    }

    override fun onDestroy() {
        webView.removeJavascriptInterface("AndroidBridge")
        webView.destroy()
        super.onDestroy()
    }

    private fun isTelevisionDevice(): Boolean {
        val uiModeManager = getSystemService(Context.UI_MODE_SERVICE) as? UiModeManager
        val isTvMode = uiModeManager?.currentModeType == Configuration.UI_MODE_TYPE_TELEVISION
        val hasLeanback = packageManager.hasSystemFeature(PackageManager.FEATURE_LEANBACK)
        val hasTouch = packageManager.hasSystemFeature(PackageManager.FEATURE_TOUCHSCREEN)
        return isTvMode || hasLeanback || !hasTouch
    }

    private fun hasConnectedGamepad(): Boolean {
        for (id in InputDevice.getDeviceIds()) {
            val dev = InputDevice.getDevice(id) ?: continue
            val sources = dev.sources
            if ((sources and InputDevice.SOURCE_GAMEPAD) == InputDevice.SOURCE_GAMEPAD ||
                (sources and InputDevice.SOURCE_JOYSTICK) == InputDevice.SOURCE_JOYSTICK
            ) {
                return true
            }
        }
        return false
    }

    private fun mapKeyAction(keyCode: Int): String? {
        return when (keyCode) {
            KeyEvent.KEYCODE_DPAD_LEFT, KeyEvent.KEYCODE_A -> "left"
            KeyEvent.KEYCODE_DPAD_RIGHT, KeyEvent.KEYCODE_D -> "right"
            KeyEvent.KEYCODE_DPAD_UP, KeyEvent.KEYCODE_W -> "up"
            KeyEvent.KEYCODE_DPAD_DOWN, KeyEvent.KEYCODE_S -> "down"
            KeyEvent.KEYCODE_BUTTON_A,
            KeyEvent.KEYCODE_DPAD_CENTER,
            KeyEvent.KEYCODE_ENTER,
            KeyEvent.KEYCODE_NUMPAD_ENTER,
            KeyEvent.KEYCODE_SPACE -> "jump"
            KeyEvent.KEYCODE_BUTTON_X,
            KeyEvent.KEYCODE_BUTTON_B,
            KeyEvent.KEYCODE_E,
            KeyEvent.KEYCODE_L -> "lantern"
            KeyEvent.KEYCODE_BUTTON_Y,
            KeyEvent.KEYCODE_H -> "hint"
            KeyEvent.KEYCODE_BUTTON_START,
            KeyEvent.KEYCODE_MENU,
            KeyEvent.KEYCODE_P -> "pause"
            KeyEvent.KEYCODE_BUTTON_L1,
            KeyEvent.KEYCODE_R -> "restart"
            KeyEvent.KEYCODE_BACK,
            KeyEvent.KEYCODE_ESCAPE,
            KeyEvent.KEYCODE_BUTTON_SELECT -> "back"
            else -> null
        }
    }

    private fun isGamepadSource(source: Int): Boolean {
        return (source and InputDevice.SOURCE_GAMEPAD) == InputDevice.SOURCE_GAMEPAD ||
            (source and InputDevice.SOURCE_JOYSTICK) == InputDevice.SOURCE_JOYSTICK ||
            (source and InputDevice.SOURCE_DPAD) == InputDevice.SOURCE_DPAD
    }

    override fun dispatchKeyEvent(event: KeyEvent): Boolean {
        val action = mapKeyAction(event.keyCode)
        // Allow typing into Login input fields without intercepting WASD/Space/Enter
        if (action != null && event.keyCode != KeyEvent.KEYCODE_VOLUME_UP && event.keyCode != KeyEvent.KEYCODE_VOLUME_DOWN) {
            if (isGamepadSource(event.source) && event.keyCode != KeyEvent.KEYCODE_DPAD_CENTER) {
                if (!gamepadSeen) {
                    gamepadSeen = true
                    evalJs("window.__ANDROID_DEVICE__ && window.__ANDROID_DEVICE__({hasGamepad:true});")
                }
            }
            // Only forward raw game keys from non-virtual/hardware or back/dpad; let text inputs handle letters
            val isLetterKey = event.keyCode in KeyEvent.KEYCODE_A..KeyEvent.KEYCODE_Z ||
                event.keyCode == KeyEvent.KEYCODE_SPACE
            if (event.action == KeyEvent.ACTION_DOWN) {
                if (event.repeatCount == 0) {
                    if (isLetterKey) {
                        evalJs("window.__ANDROID_KEY_MAYBE__ && window.__ANDROID_KEY_MAYBE__('$action', true);")
                        return super.dispatchKeyEvent(event)
                    } else {
                        evalJs("window.__ANDROID_KEY__ && window.__ANDROID_KEY__('$action', true, '${event.keyCode}');")
                        return true
                    }
                }
                return if (isLetterKey) super.dispatchKeyEvent(event) else true
            } else if (event.action == KeyEvent.ACTION_UP) {
                if (isLetterKey) {
                    evalJs("window.__ANDROID_KEY_MAYBE__ && window.__ANDROID_KEY_MAYBE__('$action', false);")
                    return super.dispatchKeyEvent(event)
                } else {
                    evalJs("window.__ANDROID_KEY__ && window.__ANDROID_KEY__('$action', false, '${event.keyCode}');")
                    return true
                }
            }
        }
        return super.dispatchKeyEvent(event)
    }

    override fun dispatchGenericMotionEvent(event: MotionEvent): Boolean {
        if ((event.source and InputDevice.SOURCE_JOYSTICK) == InputDevice.SOURCE_JOYSTICK &&
            event.action == MotionEvent.ACTION_MOVE
        ) {
            if (!gamepadSeen) {
                gamepadSeen = true
                evalJs("window.__ANDROID_DEVICE__ && window.__ANDROID_DEVICE__({hasGamepad:true});")
            }
            val rawX = event.getAxisValue(MotionEvent.AXIS_X)
            val rawY = event.getAxisValue(MotionEvent.AXIS_Y)
            val hatX = event.getAxisValue(MotionEvent.AXIS_HAT_X)
            val hatY = event.getAxisValue(MotionEvent.AXIS_HAT_Y)

            val deadZone = 0.28f
            val x = if (abs(rawX) > deadZone) rawX else 0f
            val y = if (abs(rawY) > deadZone) rawY else 0f

            if (abs(x - lastAxisX) > 0.05f || abs(y - lastAxisY) > 0.05f ||
                abs(hatX - lastHatX) > 0.1f || abs(hatY - lastHatY) > 0.1f
            ) {
                lastAxisX = x
                lastAxisY = y
                lastHatX = hatX
                lastHatY = hatY
                val combinedX = if (abs(hatX) > 0.2f) hatX else x
                val combinedY = if (abs(hatY) > 0.2f) hatY else y
                evalJs("window.__ANDROID_AXIS__ && window.__ANDROID_AXIS__($combinedX, $combinedY);")
            }
            return true
        }
        return super.dispatchGenericMotionEvent(event)
    }

    @Deprecated("Handled via dispatchKeyEvent for Android TV and older APIs")
    override fun onBackPressed() {
        evalJs("window.__ANDROID_KEY__ && window.__ANDROID_KEY__('back', true, '4');")
    }

    private fun evalJs(script: String) {
        runOnUiThread {
            if (::webView.isInitialized) {
                webView.evaluateJavascript(script, null)
            }
        }
    }

    inner class GameBridge {
        @JavascriptInterface
        fun isTV(): Boolean = isTelevisionDevice()

        @JavascriptInterface
        fun hasGamepad(): Boolean = gamepadSeen || hasConnectedGamepad()

        @JavascriptInterface
        fun vibrate(ms: Long) {
            if (ms <= 0L || isTelevisionDevice()) return
            try {
                val duration = ms.coerceIn(5L, 250L)
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                    val vm = getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as? VibratorManager
                    vm?.defaultVibrator?.vibrate(
                        VibrationEffect.createOneShot(duration, VibrationEffect.DEFAULT_AMPLITUDE)
                    )
                } else {
                    @Suppress("DEPRECATION")
                    val v = getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                        v?.vibrate(
                            VibrationEffect.createOneShot(duration, VibrationEffect.DEFAULT_AMPLITUDE)
                        )
                    } else {
                        @Suppress("DEPRECATION")
                        v?.vibrate(duration)
                    }
                }
            } catch (_: Exception) {
                // Ignore on devices without vibration hardware
            }
        }

        @JavascriptInterface
        fun exitApp() {
            runOnUiThread { finishAffinity() }
        }
    }
}
