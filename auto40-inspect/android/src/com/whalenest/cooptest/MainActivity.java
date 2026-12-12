package com.whalenest.cooptest;

import android.app.Activity;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

public final class MainActivity extends Activity {
    private WebView game;

    @Override
    protected void onCreate(Bundle savedState) {
        super.onCreate(savedState);
        final int edgeColor = 0xff0b0d12;
        getWindow().setStatusBarColor(edgeColor);
        getWindow().setNavigationBarColor(edgeColor);
        getWindow().getDecorView().setBackgroundColor(edgeColor);
        if (Build.VERSION.SDK_INT >= 30) getWindow().setDecorFitsSystemWindows(false);
        game = new WebView(this);
        game.setBackgroundColor(0xff16151b);
        WebSettings settings = game.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setBlockNetworkLoads(false);
        WebView.setWebContentsDebuggingEnabled(false);
        game.setWebViewClient(new WebViewClient(){
            @Override public android.webkit.WebResourceResponse shouldInterceptRequest(WebView view, android.webkit.WebResourceRequest request){
                android.net.Uri u=request.getUrl();
                if(!"http".equals(u.getScheme())||!"localhost".equals(u.getHost())||u.getPort()!=-1)return null;
                String path=u.getPath();
                if(path==null||!path.startsWith("/party/")||path.contains(".."))return new android.webkit.WebResourceResponse("text/plain","utf-8",null);
                String asset=path.substring(7);
                String mime=asset.endsWith(".js")?"application/javascript":android.webkit.MimeTypeMap.getSingleton().getMimeTypeFromExtension(android.webkit.MimeTypeMap.getFileExtensionFromUrl(asset));
                try{return new android.webkit.WebResourceResponse(mime==null?"application/octet-stream":mime,"utf-8",getAssets().open(asset));}
                catch(java.io.IOException e){return new android.webkit.WebResourceResponse("text/plain","utf-8",404,"Missing",java.util.Collections.emptyMap(),null);}
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view, android.webkit.WebResourceRequest req) {
                return req.isForMainFrame() || !"http://localhost/party/codex-preview.html?native=android&mode=solo&coop=single".equals(req.getUrl().toString());
            }
        });
        game.addJavascriptInterface(new Object(){@android.webkit.JavascriptInterface public String roster(){return getIntent().getStringExtra("roster");}
            @android.webkit.JavascriptInterface public boolean copyRoomCode(String code){
                if(code==null||!code.matches("WH-(?:[2-9A-HJ-NP-Z]{4}-){3}[2-9A-HJ-NP-Z]{4}"))return false;
                try{
                    android.content.ClipboardManager clipboard=(android.content.ClipboardManager)getSystemService(CLIPBOARD_SERVICE);
                    if(clipboard==null)return false;
                    clipboard.setPrimaryClip(android.content.ClipData.newPlainText("鲸巢地穴房间码",code));
                    return true;
                }catch(RuntimeException e){return false;}
            }
            @android.webkit.JavascriptInterface public void close(){runOnUiThread(()->finish());}},"PartyExit");
        setContentView(game);
        hideSystemBars();
        game.loadUrl("http://localhost/party/four-player.html?native=android");
    }

    private void hideSystemBars() {
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController controller = getWindow().getInsetsController();
            if (controller != null) {
                controller.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                controller.hide(WindowInsets.Type.systemBars());
                return;
            }
        }
        getWindow().getDecorView().setSystemUiVisibility(
            View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION |
            View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_LAYOUT_STABLE |
            View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }

    @Override
    public void onWindowFocusChanged(boolean focused) {
        super.onWindowFocusChanged(focused);
        if (focused) hideSystemBars();
    }

    @Override
    public void onBackPressed() {
        game.evaluateJavascript("window.partyBack?partyBack():false", value->{if(!"true".equals(value))finish();});
    }

    @Override
    protected void onPause() {
        game.onPause();
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        game.onResume();
    }
}

