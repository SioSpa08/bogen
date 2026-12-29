package de.physiklab.bogen;

import android.app.Activity;
import android.content.Intent;
import android.content.res.Configuration;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.util.Base64;
import android.view.HapticFeedbackConstants;
import android.view.WindowInsets;
import android.webkit.JavascriptInterface;
import android.webkit.MimeTypeMap;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;
import android.window.OnBackInvokedDispatcher;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.Collections;
import java.util.Map;

/** Zeigt das Heft. Alles kommt aus der App selbst, ins Internet kann sie gar nicht. */
public final class Heft extends Activity {
    /** Unter dieser Adresse liegen die eigenen Dateien. Sie ist bei Google genau dafür reserviert und zeigt nie ins Netz. */
    private static final String HOST = "appassets.androidplatform.net";
    private static final int LADEN = 1;
    private static final int SICHERN = 2;

    private WebView heft;
    private ValueCallback<Uri[]> auswahl;
    private byte[] zuSichern;

    @Override
    protected void onCreate(Bundle stand) {
        super.onCreate(stand);
        heft = new WebView(this);
        FrameLayout rahmen = new FrameLayout(this);
        rahmen.addView(heft);
        rahmen.setOnApplyWindowInsetsListener((v, i) -> {
            if (Build.VERSION.SDK_INT >= 30) {
                Insets r = i.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(r.left, r.top, r.right, r.bottom);
                return WindowInsets.CONSUMED;
            }
            return v.onApplyWindowInsets(i);
        });
        setContentView(rahmen);
        faerbe();

        WebSettings w = heft.getSettings();
        w.setJavaScriptEnabled(true);
        w.setDomStorageEnabled(true);
        w.setAllowFileAccess(false);
        w.setTextZoom(100);
        w.setSupportZoom(false);
        heft.setOverScrollMode(WebView.OVER_SCROLL_NEVER);
        heft.addJavascriptInterface(new Bruecke(), "bogenAndroid");
        heft.setWebViewClient(new Dateien());
        heft.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> wahl, FileChooserParams p) {
                if (auswahl != null) auswahl.onReceiveValue(null);
                auswahl = wahl;
                boolean bilder = p.getAcceptTypes().length > 0 && p.getAcceptTypes()[0].startsWith("image/");
                Intent i = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType(bilder ? "image/*" : "*/*");
                i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, p.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE);
                startActivityForResult(i, LADEN);
                return true;
            }
        });
        heft.loadUrl("https://" + HOST + "/index.html");

        if (Build.VERSION.SDK_INT >= 33) getOnBackInvokedDispatcher().registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::zurueck);
    }

    @Override
    public void onBackPressed() {
        zurueck();
    }

    /** Eine Ebene hoch. Auf der Startseite geht die App in den Hintergrund. */
    private void zurueck() {
        heft.evaluateJavascript("window.bogenZurueck?.() ?? false", ja -> {
            if (!"true".equals(ja)) moveTaskToBack(true);
        });
    }

    @Override
    public void onConfigurationChanged(Configuration neu) {
        super.onConfigurationChanged(neu);
        faerbe();
    }

    private void faerbe() {
        int tisch = getColor(R.color.tisch);
        heft.setBackgroundColor(tisch);
        ((FrameLayout) heft.getParent()).setBackgroundColor(tisch);
    }

    @Override
    protected void onActivityResult(int was, int ergebnis, Intent daten) {
        boolean gut = ergebnis == RESULT_OK && daten != null;
        if (was == LADEN && auswahl != null) {
            Uri[] orte = null;
            if (gut && daten.getClipData() != null) {
                orte = new Uri[daten.getClipData().getItemCount()];
                for (int i = 0; i < orte.length; i++) orte[i] = daten.getClipData().getItemAt(i).getUri();
            } else if (gut && daten.getData() != null) orte = new Uri[] {daten.getData()};
            auswahl.onReceiveValue(orte);
            auswahl = null;
        }
        if (was == SICHERN) {
            byte[] inhalt = zuSichern;
            zuSichern = null;
            if (!gut || inhalt == null) return;
            new Thread(() -> {
                try (OutputStream raus = getContentResolver().openOutputStream(daten.getData())) {
                    raus.write(inhalt);
                } catch (IOException | RuntimeException f) {
                    runOnUiThread(() -> Toast.makeText(this, R.string.fehler, Toast.LENGTH_LONG).show());
                }
            }).start();
        }
    }

    /** Was das Heft von Android braucht. */
    private final class Bruecke {
        @JavascriptInterface
        public void gibAus(String name, String art, String daten) {
            byte[] inhalt = Base64.decode(daten, Base64.DEFAULT);
            runOnUiThread(() -> {
                zuSichern = inhalt;
                startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(art).putExtra(Intent.EXTRA_TITLE, name), SICHERN);
            });
        }

        @JavascriptInterface
        public void spuere(String was) {
            int art = HapticFeedbackConstants.CLOCK_TICK;
            if (Build.VERSION.SDK_INT >= 30 && was.equals("fertig")) art = HapticFeedbackConstants.CONFIRM;
            if (Build.VERSION.SDK_INT >= 30 && was.equals("fehler")) art = HapticFeedbackConstants.REJECT;
            int diese = art;
            runOnUiThread(() -> heft.performHapticFeedback(diese));
        }
    }

    /** Liefert das Heft aus der App. Jede andere Adresse gibt es nicht. */
    private final class Dateien extends WebViewClient {
        private WebResourceResponse antwort(int nr, String art, InputStream inhalt) {
            Map<String, String> kopf = Collections.singletonMap("Cache-Control", "no-cache");
            return new WebResourceResponse(art, art.startsWith("text/") || art.endsWith("json") ? "utf-8" : null, nr, nr == 200 ? "OK" : "Not Found", kopf, inhalt);
        }

        @Override
        public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
            Uri u = r.getUrl();
            if ("data".equals(u.getScheme()) || "blob".equals(u.getScheme())) return null;
            String pfad = u.getPath() == null ? "" : u.getPath().replaceFirst("^/", "");
            // Offline ist die App von selbst, der Hintergrunddienst des Browsers bleibt weg
            if (pfad.equals("registerSW.js")) return antwort(200, "text/javascript", new ByteArrayInputStream(new byte[0]));
            if (HOST.equals(u.getHost())) {
                try {
                    return antwort(200, art(pfad), getAssets().open("heft/" + pfad));
                } catch (IOException f) {
                    // fällt durch: gibt es nicht
                }
            }
            return antwort(404, "text/plain", new ByteArrayInputStream(new byte[0]));
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
            return !HOST.equals(r.getUrl().getHost());
        }

        private String art(String pfad) {
            String ende = pfad.substring(pfad.lastIndexOf('.') + 1);
            switch (ende) {
                case "html": return "text/html";
                case "js": return "text/javascript";
                case "css": return "text/css";
                case "svg": return "image/svg+xml";
                case "woff2": return "font/woff2";
                case "json":
                case "webmanifest": return "application/json";
                default:
                    String m = MimeTypeMap.getSingleton().getMimeTypeFromExtension(ende);
                    return m == null ? "application/octet-stream" : m;
            }
        }
    }
}
