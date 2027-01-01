package br.com.cinemaemcasa.app;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.os.SystemClock;
import android.util.Log;
import android.view.KeyEvent;
import android.view.View;
import android.view.WindowManager;
import android.widget.Toast;

import org.mozilla.geckoview.AllowOrDeny;
import org.mozilla.geckoview.ContentBlocking;
import org.mozilla.geckoview.GeckoResult;
import org.mozilla.geckoview.GeckoRuntime;
import org.mozilla.geckoview.GeckoRuntimeSettings;
import org.mozilla.geckoview.GeckoSession;
import org.mozilla.geckoview.GeckoSessionSettings;
import org.mozilla.geckoview.GeckoView;
import org.mozilla.geckoview.WebRequestError;

/**
 * Cinema em Casa (versão para projetor/TV com Android antigo): leva junto um navegador moderno (GeckoView),
 * porque o navegador interno desses aparelhos (Chrome 66) não entende o site atual.
 * O conteúdo continua vindo do site (https://cinemaemcasa.vercel.app): atualiza sozinho, sem reinstalar.
 */
public class MainActivity extends Activity {
    private static final String TAG = "CEC";
    private static final String HOST_SITE = "cinemaemcasa.vercel.app";
    private static final String URL_INICIAL = "https://" + HOST_SITE + "/";
    // Marca "AndroidTV": o site liga o modo TV (letra maior, controle remoto, economia de dados)
    private static final String USER_AGENT =
            "Mozilla/5.0 (Android 9; Mobile; rv:128.0) Gecko/128.0 Firefox/128.0 CinemaEmCasaApp/1.0 AndroidTV";

    private static GeckoRuntime runtime;

    private GeckoView visao;
    private GeckoSession sessao;
    private boolean podeVoltar = false;
    private boolean emTelaCheia = false;
    private long ultimoVoltar = 0;

    @Override
    protected void onCreate(Bundle estado) {
        super.onCreate(estado);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

        if (runtime == null) {
            GeckoRuntimeSettings config = new GeckoRuntimeSettings.Builder()
                    .javaScriptEnabled(true)
                    .remoteDebuggingEnabled(false)
                    .aboutConfigEnabled(false)
                    .consoleOutput(true) // mensagens do site aparecem no adb logcat (filtre por CEC)
                    .contentBlocking(new ContentBlocking.Settings.Builder()
                            .antiTracking(ContentBlocking.AntiTracking.NONE)
                            .cookieBehavior(ContentBlocking.CookieBehavior.ACCEPT_ALL)
                            .build())
                    .build();
            runtime = GeckoRuntime.create(getApplicationContext(), config);
        }

        GeckoSessionSettings ajustes = new GeckoSessionSettings.Builder()
                .userAgentOverride(USER_AGENT)
                .viewportMode(GeckoSessionSettings.VIEWPORT_MODE_MOBILE)
                .usePrivateMode(false)
                .build();
        sessao = new GeckoSession(ajustes);

        sessao.setNavigationDelegate(new GeckoSession.NavigationDelegate() {
            @Override
            public GeckoResult<AllowOrDeny> onLoadRequest(GeckoSession s, LoadRequest pedido) {
                Uri u = Uri.parse(pedido.uri);
                String esquema = u.getScheme();
                String host = u.getHost();
                if ("resource".equals(esquema) || "about".equals(esquema) || "data".equals(esquema) || "blob".equals(esquema)) {
                    return GeckoResult.fromValue(AllowOrDeny.ALLOW);
                }
                if (host != null && host.equals(HOST_SITE)) {
                    return GeckoResult.fromValue(AllowOrDeny.ALLOW);
                }
                // Só trata como "link clicado" quando a pessoa navega para fora; recursos da página não passam por aqui.
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, u));
                } catch (Exception e) {
                    Log.w(TAG, "sem aplicativo para " + u);
                }
                return GeckoResult.fromValue(AllowOrDeny.DENY);
            }

            @Override
            public void onCanGoBack(GeckoSession s, boolean pode) {
                podeVoltar = pode;
            }

            @Override
            public GeckoResult<String> onLoadError(GeckoSession s, String uri, WebRequestError erro) {
                return GeckoResult.fromValue("resource://android/assets/offline.html");
            }
        });

        sessao.setContentDelegate(new GeckoSession.ContentDelegate() {
            @Override
            public void onFullScreen(GeckoSession s, boolean telaCheia) {
                emTelaCheia = telaCheia;
                modoImersivo();
            }
        });

        sessao.open(runtime);
        visao = new GeckoView(this);
        visao.setBackgroundColor(Color.BLACK);
        visao.setSession(sessao);
        setContentView(visao);

        if (estado == null) {
            sessao.loadUri(URL_INICIAL);
        }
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
            // Sai da tela cheia do player, se estiver nela
            if (emTelaCheia) {
                sessao.exitFullScreen();
                return true;
            }
            if (podeVoltar) {
                sessao.goBack();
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
    protected void onPause() {
        super.onPause();
        if (sessao != null) sessao.setActive(false);
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (sessao != null) sessao.setActive(true);
    }
}
