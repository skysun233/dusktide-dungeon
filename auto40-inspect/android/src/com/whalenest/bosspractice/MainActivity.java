package com.whalenest.bosspractice;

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
    private GameView game;
    private CloudHost cloud;
    private final LegacyProfile legacy = new LegacyProfile();

    private final class GameView extends WebView {
        GameView() { super(MainActivity.this); }

        @Override protected void onWindowVisibilityChanged(int visibility) {
            super.onWindowVisibilityChanged(pilot ? View.VISIBLE : visibility);
        }
        void syncVisibility() {
            onWindowVisibilityChanged(getWindowVisibility());
        }
    }

    @Override
    protected void onCreate(Bundle savedState) {
        super.onCreate(savedState);
        final int edgeColor = 0xff0b0d12;
        getWindow().setStatusBarColor(edgeColor);
        getWindow().setNavigationBarColor(edgeColor);
        getWindow().getDecorView().setBackgroundColor(edgeColor);
        if (Build.VERSION.SDK_INT >= 30) getWindow().setDecorFitsSystemWindows(false);
        game = new GameView();
        if(Build.VERSION.SDK_INT>=26)game.setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT,false);
        game.setBackgroundColor(0xff16151b);
        WebSettings settings = game.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setBlockNetworkLoads(true);
        WebView.setWebContentsDebuggingEnabled(false);
        game.addJavascriptInterface(new Object(){
            @android.webkit.JavascriptInterface public void openMultiplayer(String heroes){
                runOnUiThread(()->startActivity(new android.content.Intent(MainActivity.this,com.whalenest.cooptest.MainActivity.class).putExtra("roster",heroes)));
            }
            @android.webkit.JavascriptInterface public void active(boolean on){
                runOnUiThread(()->setPilot(on));
            }
        },"AdventureHost");
        game.setWebViewClient(new WebViewClient(){
            private boolean isSkillPreview(String url) {
                return "file:///android_asset/codex-preview.html?native=android&mode=solo&coop=single".equals(url);
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view,String url) {
                return !isSkillPreview(url);
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view,android.webkit.WebResourceRequest request) {
                return request.isForMainFrame() || !isSkillPreview(request.getUrl().toString());
            }
        });
        game.addJavascriptInterface(new ArenaStore(this),"BellArenaHost");
        cloud = new CloudHost(game);
        game.addJavascriptInterface(cloud,"CloudHost");
        setContentView(game);
        hideSystemBars();
        final String entry = "file:///android_asset/index.html?native=android&mode=solo&coop=single";
        android.content.SharedPreferences migrations = getSharedPreferences("dungeon_migrations", MODE_PRIVATE);
        if (migrations.getBoolean("legacy_web_storage_read",false)) game.loadUrl(entry);
        else legacy.read(this, value -> {
            if (isDestroyed()) return;
            if (value != null) {
                cloud.setLegacy(value);
                migrations.edit().putBoolean("legacy_web_storage_read",true).apply();
            }
            game.loadUrl(entry);
        });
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
        game.evaluateJavascript(
            "(function(){if(window.G?.cloudSave?.isOpen){G.cloudSave.close();return true;}if(window.G?.fishExchange?.isOpen){G.fishExchange.close();return true;}var catalog=document.querySelector('#dungeon-catalog .leave');if(catalog){catalog.click();return true;}if(window.G&&G.qinyinCG&&G.qinyinCG.open){G.qinyinCG.close();return true;}var editor=document.querySelector('#adventure-editor');if(editor){editor.querySelector('select').parentElement.lastElementChild.click();return true;}var sheet=document.querySelector('#trial-sheet');"
            + "if(!sheet){var api=window.G&&G.mainAPI;"
            + "if(!api || api.getScene()==='menu')return false;"
            + "if(api.getScene()==='play')api.setScene('pause');"
            + "else if(api.getScene()==='pause')api.setScene('play');"
            + "else window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',code:'Escape'}));"
            + "return true;}"
            + "if(!sheet.hidden)return false;"
            + "window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}));return true;})()",
            result -> { if ("false".equals(result)) finish(); });
    }

    private boolean hidden, pilot;
    private int generation;
    private final android.os.Handler handler=new android.os.Handler(android.os.Looper.getMainLooper());
    private void setPilot(boolean on){
        if(isDestroyed() || pilot==on)return;
        pilot=on;
        game.syncVisibility();
        android.content.Intent service=new android.content.Intent(this,AdventureService.class);
        if(on){
            if(Build.VERSION.SDK_INT>=26)startForegroundService(service);else startService(service);
            if(hidden){game.onResume();startPulse();}
        }else{generation++;stopService(service);if(hidden)game.onPause();}
    }
    private void startPulse(){
        final int token=++generation;
        final long[] last={android.os.SystemClock.uptimeMillis()};
        final Runnable pulse=new Runnable(){
            public void run(){
                if(token!=generation||!hidden||!pilot)return;
                long now=android.os.SystemClock.uptimeMillis();
                int steps=(int)Math.min(12,(now-last[0])*60/1000);
                if(steps<1){handler.postDelayed(this,16);return;}
                last[0]+=steps*1000L/60;
                if(now-last[0]>200)last[0]=now;
                game.evaluateJavascript("window.G && G.backgroundPulse("+steps+")",result->{
                    if(token!=generation||!hidden)return;
                    if("false".equals(result))setPilot(false);
                    else handler.postDelayed(this,"true".equals(result)?42:250);
                });
            }
        };
        handler.postDelayed(pulse,50);
    }
    @Override protected void onPause(){
        hidden=true;
        final int token=++generation;
        game.evaluateJavascript("window.adventureHidden=true;window.G?.mainAPI?.saveRun();Boolean(window.G?.canAdventureBackground?.())", result -> {
            if(!hidden || isDestroyed() || token!=generation)return;
            if("true".equals(result)){
                if(pilot)startPulse();else setPilot(true);
            }else if(!pilot)game.onPause();
        });
        if(pilot)startPulse();
        super.onPause();
    }
    @Override protected void onResume(){
        super.onResume();hidden=false;generation++;game.onResume();
        game.evaluateJavascript("window.adventureHidden=false",null);
    }
    @Override protected void onDestroy(){
        generation++;handler.removeCallbacksAndMessages(null);
        stopService(new android.content.Intent(this,AdventureService.class));
        game.removeJavascriptInterface("BellArenaHost");
        legacy.dispose();cloud.close();game.removeJavascriptInterface("CloudHost");
        game.removeJavascriptInterface("AdventureHost");game.destroy();super.onDestroy();
    }
}

