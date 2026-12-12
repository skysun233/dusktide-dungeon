package com.whalenest.bosspractice;

import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import javax.net.ssl.HttpsURLConnection;
import org.json.JSONObject;

final class CloudHost {
    private static final String API_PATH = "/api/whalenest/v1/";
    private static final int MAX_BYTES = 1536 * 1024;
    private static final int MAX_BASE = 300;
    private static final Pattern BASE = Pattern.compile("^https://(?:[A-Za-z0-9-]+(?:\\.[A-Za-z0-9-]+)*|\\[[0-9A-Fa-f:.]+\\])(?::(\\d{1,5}))?$");
    private final ExecutorService queue = Executors.newSingleThreadExecutor();
    private final WebView view;
    private volatile String legacy = "";

    CloudHost(WebView view) { this.view = view; }
    void setLegacy(String value) { legacy = value; }
    @JavascriptInterface public String legacyProfile() { return legacy; }

    private static boolean allowed(String method, String route) {
        return ("POST".equals(method) && ("login".equals(route) || "register".equals(route) || "welcome-gift".equals(route)))
            || ("save".equals(route) && ("GET".equals(method) || "PUT".equals(method)))
            || ("session".equals(route) && ("GET".equals(method) || "DELETE".equals(method)));
    }

    /** base 由游戏端按「联机服务器设置」传入：没配置就返回 503，不发起任何请求。 */
    @JavascriptInterface public void send(String id, String method, String route, String token, String body, String base) {
        if (id == null || !id.matches("[a-fA-F0-9-]{20,60}") || !allowed(method, route)) return;
        byte[] bytes = body == null ? new byte[0] : body.getBytes(StandardCharsets.UTF_8);
        if (bytes.length > MAX_BYTES) {
            finish(id, 413, "{\"error\":\"存档超出大小限制\"}");
            return;
        }
        if (token == null || !token.matches("(?:[a-f0-9]{64})?")) return;
        String endpoint = normalizeBase(base);
        if (endpoint == null) {
            finish(id, 503, "{\"error\":\"尚未配置账号服务器\"}");
            return;
        }
        queue.execute(() -> request(id, method, route, token, bytes, endpoint));
    }

    /** 只接受 https 站点根地址；空、same-origin、http、带路径或凭据的都返回 null。 */
    private static String normalizeBase(String value) {
        if (value == null) return null;
        String raw = value.trim();
        if (raw.isEmpty() || raw.length() > MAX_BASE) return null;
        Matcher matcher = BASE.matcher(raw);
        if (!matcher.matches()) return null;
        String port = matcher.group(1);
        if (port != null) {
            int number = Integer.parseInt(port);
            if (number < 1 || number > 65535) return null;
        }
        return raw;
    }

    private void request(String id, String method, String route, String token, byte[] body, String endpoint) {
        HttpsURLConnection link = null;
        try {
            link = (HttpsURLConnection) new URL(endpoint + API_PATH + route).openConnection();
            link.setConnectTimeout(8000);
            link.setReadTimeout(8000);
            link.setInstanceFollowRedirects(false);
            link.setRequestMethod(method);
            link.setUseCaches(false);
            link.setRequestProperty("Accept", "application/json");
            if (!token.isEmpty()) link.setRequestProperty("Authorization", "Bearer " + token);
            if ("PUT".equals(method) || "POST".equals(method)) {
                link.setDoOutput(true);
                link.setFixedLengthStreamingMode(body.length);
                link.setRequestProperty("Content-Type", "application/json");
                try (OutputStream output = link.getOutputStream()) { output.write(body); }
            }
            int status = link.getResponseCode();
            if (status >= 300 && status < 400) throw new IllegalStateException("Redirect");
            try (InputStream input = status >= 400 ? link.getErrorStream() : link.getInputStream()) {
                if (input == null) throw new IllegalStateException("Missing response");
                ByteArrayOutputStream buffer = new ByteArrayOutputStream();
                byte[] block = new byte[8192];
                for (int len; (len = input.read(block)) != -1;) {
                    if (buffer.size() + len > MAX_BYTES + 4096) throw new IllegalStateException("Response size");
                    buffer.write(block, 0, len);
                }
                finish(id, status, buffer.toString("UTF-8"));
            }
        } catch (Exception ignored) {
            finish(id, 503, "{\"error\":\"无法连接账号服务器\"}");
        } finally {
            if (link != null) link.disconnect();
        }
    }

    private void finish(String id, int status, String body) {
        String script = "window.cloudResult?.(" + JSONObject.quote(id) + "," + status + ","
            + JSONObject.quote(body).replace("\u2028","\\u2028").replace("\u2029","\\u2029") + ")";
        view.post(() -> { if (!queue.isShutdown()) view.evaluateJavascript(script,null); });
    }

    void close() { queue.shutdownNow(); }
}
