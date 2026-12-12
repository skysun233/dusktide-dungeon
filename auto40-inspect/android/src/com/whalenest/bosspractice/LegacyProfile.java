package com.whalenest.bosspractice;

import android.app.Activity;
import android.os.Handler;
import android.os.Looper;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.ByteArrayInputStream;
import java.nio.charset.StandardCharsets;
import org.json.JSONTokener;

final class LegacyProfile {
    interface Callback { void accept(String value); }
    private static final String ADDRESS = "https://dungeon.local/__profile_migration";
    private final Handler main = new Handler(Looper.getMainLooper());
    private WebView probe;

    void read(Activity activity, Callback complete) {
        probe = new WebView(activity);
        probe.getSettings().setJavaScriptEnabled(true);
        probe.getSettings().setDomStorageEnabled(true);
        probe.getSettings().setAllowFileAccess(false);
        probe.getSettings().setAllowContentAccess(false);
        probe.getSettings().setBlockNetworkLoads(true);
        Runnable timeout = () -> {
            if (probe == null) return;
            dispose();
            complete.accept(null);
        };
        probe.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                if (!ADDRESS.equals(request.getUrl().toString())) return null;
                byte[] html = "<!doctype html><meta charset=utf-8>".getBytes(StandardCharsets.UTF_8);
                return new WebResourceResponse("text/html","UTF-8",new ByteArrayInputStream(html));
            }
            @Override public void onPageFinished(WebView view, String url) {
                if (probe != view || !ADDRESS.equals(url)) return;
                view.evaluateJavascript(
                    "try{JSON.stringify([localStorage.getItem('wk_dungeon_v1')||localStorage.getItem('pk5'),localStorage.getItem('wk_dungeon_v1_run')||localStorage.getItem('pk5_run')])}catch{null}",
                    raw -> {
                        if (probe == null) return;
                        main.removeCallbacks(timeout);
                        String value = null;
                        if (raw != null && raw.length() < 1_500_000) {
                            try {
                                Object parsed = new JSONTokener(raw).nextValue();
                                if (parsed instanceof String) value = (String)parsed;
                            } catch (Exception ignored) {}
                        }
                        dispose();
                        complete.accept(value);
                    });
            }
        });
        main.postDelayed(timeout,2500);
        probe.loadUrl(ADDRESS);
    }

    void dispose() {
        if (probe == null) return;
        probe.destroy();
        probe = null;
    }
}
