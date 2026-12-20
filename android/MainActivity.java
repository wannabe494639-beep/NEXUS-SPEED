package io.github.wannabe494639.nexusspeed;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.print.PrintManager;
import android.util.Base64;
import android.webkit.*;
import android.widget.Toast;
import android.view.WindowInsets;
import android.view.Window;
import java.io.*;

public class MainActivity extends Activity {
    private static final String ORIGIN = "https://appassets.androidplatform.net";
    private WebView web;
    private byte[] pending;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().setStatusBarColor(Color.rgb(7,10,18));
        getWindow().setNavigationBarColor(Color.rgb(7,10,18));
        getWindow().getDecorView().setSystemUiVisibility(0);
        web = new WebView(this);
        web.setBackgroundColor(Color.rgb(7,10,18));
        if (android.os.Build.VERSION.SDK_INT >= 35) {
            web.setOnApplyWindowInsetsListener((view, insets) -> {
                android.graphics.Insets edges = insets.getInsets(android.view.WindowInsets.Type.systemBars() | android.view.WindowInsets.Type.displayCutout());
                view.setPadding(edges.left, edges.top, edges.right, edges.bottom);
                return insets;
            });
        }
        setContentView(web);
        WebSettings settings = web.getSettings();
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        web.setWebChromeClient(new WebChromeClient());
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView w, WebResourceRequest request) {
                Uri u = request.getUrl();
                if (request.hasGesture() && "https".equals(u.getScheme()) && "support-valorant.riotgames.com".equals(u.getHost())) {
                    try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception ignored) {}
                }
                return true;
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView w, WebResourceRequest request) {
                Uri u = request.getUrl();
                if (!u.toString().startsWith(ORIGIN + "/")) return null;
                String file = u.getPath().substring(1);
                if (file.isEmpty()) file = "index.html";
                String type = file.endsWith(".js") ? "application/javascript" :
                        file.endsWith(".css") ? "text/css" : file.endsWith(".html") ? "text/html" :
                        file.endsWith(".woff2") ? "font/woff2" : file.endsWith(".woff") ? "font/woff" :
                        file.endsWith(".svg") ? "image/svg+xml" : "application/json";
                try {
                    if (file.contains("..")) throw new IOException();
                    return new WebResourceResponse(type, type.startsWith("font") ? null : "UTF-8", getAssets().open(file));
                } catch (IOException ex) {
                    return new WebResourceResponse("text/plain","UTF-8",404,"Not Found",null,new ByteArrayInputStream(new byte[0]));
                }
            }
        });
        web.addJavascriptInterface(new Export(), "NexusAndroid");
        web.loadUrl(ORIGIN + "/");
    }

    public final class Export {
        @JavascriptInterface public void printReport() {
            runOnUiThread(() -> ((PrintManager)getSystemService(PRINT_SERVICE)).print("Nexus Speed", web.createPrintDocumentAdapter("Nexus Speed"), null));
        }
        @JavascriptInterface public void save(String format, String data) {
            if (!format.matches("PNG|CSV|JSON")) return;
            final byte[] bytes = Base64.decode(data, Base64.DEFAULT);
            runOnUiThread(() -> {
                if (pending != null) return;
                pending = bytes;
                String type = format.equals("PNG") ? "image/png" : format.equals("CSV") ? "text/csv" : "application/json";
                startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                        .setType(type).putExtra(Intent.EXTRA_TITLE,"Nexus."+format.toLowerCase(java.util.Locale.ROOT)), 1);
            });
        }
    }

    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request,result,data);
        if (request != 1) return;
        byte[] report = pending;
        pending = null;
        if (result != RESULT_OK || data == null || report == null) return;
        try (OutputStream out = getContentResolver().openOutputStream(data.getData())) {
            out.write(report);
        } catch (Exception e) {
            Toast.makeText(this,"Export fehlgeschlagen",Toast.LENGTH_LONG).show();
        }
    }
    @Override protected void onDestroy() {
        web.destroy();
        super.onDestroy();
    }
}
