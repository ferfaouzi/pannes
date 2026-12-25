package tn.atelier.pannes;

import android.Manifest;
import android.app.Activity;
import android.content.*;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.*;
import android.util.Base64;
import android.webkit.*;
import android.widget.Toast;
import java.io.*;

public class MainActivity extends Activity {
    static final int SAVE = 1, OPEN = 2, CAMERA = 3, PICK = 4;
    static final long MAX_IMPORT = 300L * 1024 * 1024;
    WebView web;
    PermissionRequest camera;
    ValueCallback<Uri[]> picker;
    Db db;

    @Override public void onCreate(Bundle b) {
        super.onCreate(b);
        db = new Db(this);
        photoDir().mkdirs();
        if ((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0) WebView.setWebContentsDebuggingEnabled(true);
        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setTextZoom(100);
        s.setAllowFileAccess(true);
        s.setAllowContentAccess(false);
        s.setMediaPlaybackRequiresUserGesture(false);
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, String url) { return true; }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public void onPermissionRequest(PermissionRequest r) {
                String[] res = r.getResources();
                if (res.length != 1 || !PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(res[0])) { r.deny(); return; }
                if (checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) { r.grant(res); return; }
                if (camera != null) camera.deny();
                camera = r;
                requestPermissions(new String[]{Manifest.permission.CAMERA}, CAMERA);
            }
            @Override public void onPermissionRequestCanceled(PermissionRequest r) { if (r == camera) camera = null; }
            @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (picker != null) picker.onReceiveValue(null);
                picker = cb;
                try {
                    startActivityForResult(new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType("image/*"), PICK);
                } catch (ActivityNotFoundException e) {
                    picker = null;
                    cb.onReceiveValue(null);
                    say("nofileapp");
                }
                return true;
            }
        });
        web.addJavascriptInterface(new Bridge(), "Native");
        setContentView(web);
        web.loadUrl("file:///android_asset/index.html");
    }

    File photoDir() { return new File(getFilesDir(), "photos"); }
    File outFile() { return new File(getCacheDir(), "export.bin"); }
    File inFile() { return new File(getCacheDir(), "import.bin"); }

    @Override public void onRequestPermissionsResult(int req, String[] names, int[] results) {
        if (req != CAMERA || camera == null) return;
        PermissionRequest r = camera;
        camera = null;
        if (results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED) r.grant(new String[]{PermissionRequest.RESOURCE_VIDEO_CAPTURE});
        else r.deny();
    }

    @Override public void onBackPressed() {
        web.evaluateJavascript("window.onBack?onBack():false", new ValueCallback<String>() {
            @Override public void onReceiveValue(String v) { if (!"true".equals(v)) moveTaskToBack(true); }
        });
    }

    @Override protected void onActivityResult(int req, int res, Intent data) {
        super.onActivityResult(req, res, data);
        Uri uri = res == RESULT_OK && data != null ? data.getData() : null;
        if (req == PICK) {
            if (picker != null) picker.onReceiveValue(uri == null ? null : new Uri[]{uri});
            picker = null;
            return;
        }
        if (uri == null) return;
        try {
            if (req == SAVE) {
                pipe(new FileInputStream(outFile()), getContentResolver().openOutputStream(uri, "wt"), Long.MAX_VALUE);
                outFile().delete();
                say("saved");
            } else if (req == OPEN) {
                pipe(getContentResolver().openInputStream(uri), new FileOutputStream(inFile()), MAX_IMPORT);
                say("import");
            }
        } catch (Exception e) { say("fileerror"); }
    }

    static void pipe(InputStream in, OutputStream out, long max) throws IOException {
        try {
            byte[] buf = new byte[65536];
            int n;
            long total = 0;
            while ((n = in.read(buf)) > 0) {
                if ((total += n) > max) throw new IOException("too large");
                out.write(buf, 0, n);
            }
        } finally { in.close(); out.close(); }
    }

    /** L'activité peut avoir été recréée pendant le choix du fichier : la page rappelle dès qu'elle est prête. */
    void say(final String event) {
        runOnUiThread(new Runnable() { @Override public void run() { web.evaluateJavascript("window._ev=window._ev||[];_ev.push('" + event + "');window.onNative&&onNative()", null); } });
        if (web.getProgress() < 100) {
            new Handler(Looper.getMainLooper()).postDelayed(new Runnable() { @Override public void run() { say(event); } }, 500);
        }
    }

    void start(final Intent i, final int req) {
        runOnUiThread(new Runnable() { @Override public void run() {
            try { startActivityForResult(i, req); }
            catch (ActivityNotFoundException e) { Toast.makeText(MainActivity.this, "Aucune application ne peut faire cette opération", Toast.LENGTH_LONG).show(); }
        } });
    }

    static boolean safe(String id) { return id != null && id.matches("[A-Za-z0-9_-]{1,80}"); }

    static String hex(byte[] b) { StringBuilder s = new StringBuilder(); for (byte x : b) s.append(String.format("%02x", x)); return s.toString(); }

    class Bridge {
        @JavascriptInterface public String sha256(String s) throws Exception { return hex(java.security.MessageDigest.getInstance("SHA-256").digest(s.getBytes("UTF-8"))); }
        /** PBKDF2-HMAC-SHA256, un bloc de 32 octets. Écrit à la main car Android 7 ne le fournit pas. */
        @JavascriptInterface public String pbkdf2(String pass, String saltHex, int iter) {
            try {
                byte[] key = pass.getBytes("UTF-8"), salt = new byte[saltHex.length() / 2];
                for (int i = 0; i < salt.length; i++) salt[i] = (byte) Integer.parseInt(saltHex.substring(2 * i, 2 * i + 2), 16);
                javax.crypto.Mac mac = javax.crypto.Mac.getInstance("HmacSHA256");
                mac.init(new javax.crypto.spec.SecretKeySpec(key.length == 0 ? new byte[1] : key, "HmacSHA256"));
                mac.update(salt);
                byte[] u = mac.doFinal(new byte[]{0, 0, 0, 1}), r = u.clone();
                for (int n = 1; n < iter; n++) { u = mac.doFinal(u); for (int i = 0; i < 32; i++) r[i] ^= u[i]; }
                return hex(r);
            } catch (Exception e) { return ""; }
        }
        /** Données de Pannes 1.x, laissées intactes. */
        @JavascriptInterface public String loadV1() { return getSharedPreferences("data", MODE_PRIVATE).getString("db", ""); }
        @JavascriptInterface public String page(double after) { try { return db.page((long) after); } catch (Exception e) { return ""; } }
        @JavascriptInterface public boolean commit(String rows, boolean wipe) { return db.commit(rows, wipe); }
        @JavascriptInterface public String meta(String k) { return db.meta(k); }
        @JavascriptInterface public boolean setMeta(String k, String v) { try { return db.setMeta(k, v); } catch (Exception e) { return false; } }

        @JavascriptInterface public boolean photoPut(String id, String b64, boolean dirty) {
            if (!safe(id)) return false;
            File tmp = new File(photoDir(), id + ".tmp"), f = new File(photoDir(), id);
            try {
                FileOutputStream o = new FileOutputStream(tmp);
                try { o.write(Base64.decode(b64, Base64.DEFAULT)); o.getFD().sync(); } finally { o.close(); }
                return tmp.renameTo(f) && db.addPhoto(id, dirty ? 1 : 0);
            } catch (Exception e) { tmp.delete(); return false; }
        }
        @JavascriptInterface public String photoGet(String id) {
            if (!safe(id)) return "";
            try {
                ByteArrayOutputStream o = new ByteArrayOutputStream();
                pipe(new FileInputStream(new File(photoDir(), id)), o, 20000000);
                return Base64.encodeToString(o.toByteArray(), Base64.NO_WRAP);
            } catch (Exception e) { return ""; }
        }
        @JavascriptInterface public String photoList(boolean dirty) { return db.photos(dirty); }

        @JavascriptInterface public void copy(final String s) {
            runOnUiThread(new Runnable() { @Override public void run() {
                ((ClipboardManager) getSystemService(CLIPBOARD_SERVICE)).setPrimaryClip(ClipData.newPlainText("panne", s));
            } });
        }
        @JavascriptInterface public void vibrate() { ((Vibrator) getSystemService(VIBRATOR_SERVICE)).vibrate(400); }

        /** Export : la page écrit le fichier par morceaux dans le cache, puis Android demande où l'enregistrer. */
        @JavascriptInterface public boolean outAppend(String b64, boolean first) {
            try {
                FileOutputStream o = new FileOutputStream(outFile(), !first);
                try { o.write(Base64.decode(b64, Base64.DEFAULT)); } finally { o.close(); }
                return true;
            } catch (Exception e) { return false; }
        }
        @JavascriptInterface public void outSave(String name, String mime) {
            start(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(mime).putExtra(Intent.EXTRA_TITLE, name), SAVE);
        }
        @JavascriptInterface public void openFile() {
            start(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*"), OPEN);
        }
        @JavascriptInterface public double inSize() { return inFile().length(); }
        @JavascriptInterface public String inRead(double offset, int len) {
            try {
                RandomAccessFile f = new RandomAccessFile(inFile(), "r");
                try {
                    f.seek((long) offset);
                    byte[] b = new byte[(int) Math.min(len, f.length() - (long) offset)];
                    f.readFully(b);
                    return Base64.encodeToString(b, Base64.NO_WRAP);
                } finally { f.close(); }
            } catch (Exception e) { return ""; }
        }
        @JavascriptInterface public void inDone() { inFile().delete(); }
    }
}
