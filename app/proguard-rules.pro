# Keep JavaScript interface methods callable from WebView
-keepclassmembers class com.lyingcastle.app.MainActivity$GameBridge {
    @android.webkit.JavascriptInterface <methods>;
}
