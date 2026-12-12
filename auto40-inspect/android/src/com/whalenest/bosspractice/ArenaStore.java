package com.whalenest.bosspractice;

import android.content.Context;
import android.util.AtomicFile;
import android.webkit.JavascriptInterface;
import java.io.File;
import java.io.FileOutputStream;
import java.nio.charset.StandardCharsets;
import org.json.JSONObject;

public final class ArenaStore {
    private static final int MAX_BYTES = 256 * 1024;
    private static final long JS_MAX_INTEGER = 9007199254740991L;
    private final AtomicFile journal;

    ArenaStore(Context context) {
        journal = new AtomicFile(new File(context.getFilesDir(), "bell_arena_v1.json"));
    }

    @JavascriptInterface public synchronized String read() {
        try {
            byte[] record = journal.readFully();
            if (record.length <= MAX_BYTES) {
                return new String(record, StandardCharsets.UTF_8);
            }
        } catch (Exception ignored) {
            // A new install has no arena journal until the first committed action.
        }
        return "";
    }

    @JavascriptInterface public synchronized boolean commit(String record) {
        if (record == null) return false;
        byte[] data = record.getBytes(StandardCharsets.UTF_8);
        if (data.length == 0 || data.length > MAX_BYTES) return false;
        FileOutputStream output = null;
        try {
            JSONObject value = new JSONObject(record);
            long revision = value.getLong("revision");
            long gold = value.getLong("gold");
            if (revision < 1 || revision > JS_MAX_INTEGER || gold < 0 || gold > JS_MAX_INTEGER
                    || value.getJSONObject("arena").getInt("v") != 1) return false;
            output = journal.startWrite();
            output.write(data);
            output.getFD().sync();
            journal.finishWrite(output);
            return true;
        } catch (Exception ignored) {
            if (output != null) journal.failWrite(output);
            return false;
        }
    }
}
