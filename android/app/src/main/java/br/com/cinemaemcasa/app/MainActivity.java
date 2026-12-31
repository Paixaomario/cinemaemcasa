package br.com.cinemaemcasa.app;

import android.app.Activity;
import android.app.UiModeManager;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.os.SystemClock;
import android.util.Log;
import android.view.KeyEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.webkit.CookieManager;
import android.webkit.PermissionRequest;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;

/**
 * Cinema em Casa: "navegador dedicado" em tela cheia que abre sempre o site atual.
 * Todo o conteúdo e as telas vêm do site (https://cinemaemcasa.vercel.app): ao publicar uma novidade,
 * ela aparece aqui na próxima abertura, sem reinstalar o aplicativo.
 */
public class MainActivity extends Activity {
    private static final String TAG = "CEC";
    private static final String HOST_SITE = "cinemaemcasa.vercel.app";
    private static final String URL_INICIAL = "https://" + HOST_SITE + "/";

    private FrameLayout raiz;
    private WebView web;
    private View telaCheia;
    private WebChromeClient.CustomViewCallback aoSairTelaCheia;
    private long ultimoVoltar = 0;

    @Override
    protected void onCreate(Bundle estado) {
        super.onCreate(estado);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

        raiz = new FrameLayout(this);
        raiz.setBackgroundColor(Color.BLACK);

        web = new WebView(this);
        web.setBackgroundColor(Color.BLACK);
        configurar();
        raiz.addView(web, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        setContentView(raiz);

        if (estado != null) {
            web.restoreState(estado);
        } else {
            web.loadUrl(URL_INICIAL);
        }
        web.requestFocus();
        modoImersivo();
    }

    private boolean ehTv() {
        try {
            UiModeManager ui = (UiModeManager) getSystemService(UI_MODE_SERVICE);
            if (ui != null && ui.getCurrentModeType() == Configuration.UI_MODE_TYPE_TELEVISION) return true;
        } catch (Exception ignorar) { /* segue */ }
        PackageManager pm = getPackageManager();
        return pm.hasSystemFeature("android.software.leanback")
                || !pm.hasSystemFeature(PackageManager.FEATURE_TOUCHSCREEN);
    }

    private void configurar() {
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setAllowContentAccess(false);
        s.setAllowFileAccess(false);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(false);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);

        // O site reconhece "AndroidTV" no identificador e liga o modo TV (letra maior, controle remoto).
        String ua = s.getUserAgentString() + " CinemaEmCasaApp/1.0" + (ehTv() ? " AndroidTV" : "");
        s.setUserAgentString(ua);

        CookieManager cookies = CookieManager.getInstance();
        cookies.setAcceptCookie(true);
        cookies.setAcceptThirdPartyCookies(web, true);

        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
                Uri u = req.getUrl();
                String host = u.getHost();
                String esquema = u.getScheme();
                if ("file".equals(esquema) || "about".equals(esquema)) return false;
                if (host != null && host.equals(HOST_SITE)) return false;
                // outros endereços (WhatsApp, etc.) abrem fora do aplicativo
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, u));
                } catch (Exception e) {
                    Log.w(TAG, "sem aplicativo para " + u);
                }
                return true;
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest req, WebResourceError erro) {
                if (req.isForMainFrame()) {
                    view.loadUrl("file:///android_asset/offline.html");
                }
            }
        });

        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onShowCustomView(View view, CustomViewCallback callback) {
                if (telaCheia != null) {
                    callback.onCustomViewHidden();
                    return;
                }
                telaCheia = view;
                aoSairTelaCheia = callback;
                raiz.addView(view, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
                web.setVisibility(View.GONE);
                modoImersivo();
            }

            @Override
            public void onHideCustomView() {
                sairTelaCheia();
            }

            @Override
            public Bitmap getDefaultVideoPoster() {
                return Bitmap.createBitmap(1, 1, Bitmap.Config.ARGB_8888);
            }

            @Override
            public void onPermissionRequest(PermissionRequest request) {
                request.deny(); // sem câmera/microfone
            }
        });
    }

    private void sairTelaCheia() {
        if (telaCheia == null) return;
        raiz.removeView(telaCheia);
        telaCheia = null;
        web.setVisibility(View.VISIBLE);
        if (aoSairTelaCheia != null) {
            try { aoSairTelaCheia.onCustomViewHidden(); } catch (Exception ignorar) { /* ok */ }
            aoSairTelaCheia = null;
        }
        web.requestFocus();
        modoImersivo();
    }

    @SuppressWarnings("deprecation")
    private void modoImersivo() {
        getWindow().getDecorView().setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                        | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                        | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                        | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                        | View.SYSTEM_UI_FLAG_FULLSCREEN
                        | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
    }

    @Override
    public void onWindowFocusChanged(boolean temFoco) {
        super.onWindowFocusChanged(temFoco);
        if (temFoco) modoImersivo();
    }

    @Override
    public boolean onKeyDown(int codigo, KeyEvent evento) {
        if (codigo == KeyEvent.KEYCODE_BACK) {
            if (telaCheia != null) {
                sairTelaCheia();
                return true;
            }
            if (web.canGoBack()) {
                web.goBack();
                return true;
            }
            long agora = SystemClock.elapsedRealtime();
            if (agora - ultimoVoltar < 2000) {
                finish();
                return true;
            }
            ultimoVoltar = agora;
            Toast.makeText(this, "Aperte voltar de novo para sair", Toast.LENGTH_SHORT).show();
            return true;
        }
        return super.onKeyDown(codigo, evento);
    }

    @Override
    protected void onSaveInstanceState(Bundle saida) {
        super.onSaveInstanceState(saida);
        web.saveState(saida);
    }

    @Override
    protected void onPause() {
        super.onPause();
        web.onPause();
        CookieManager.getInstance().flush();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
    }

    @Override
    protected void onDestroy() {
        raiz.removeAllViews();
        web.destroy();
        super.onDestroy();
    }
}
