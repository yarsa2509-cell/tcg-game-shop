const fs = require('fs');
const path = require('path');

const rootPkg = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'package.json'), 'utf8'));
const ver = String(rootPkg.version || '22.0.0').trim();
const parts = ver.split('.').map((n) => parseInt(n, 10) || 0);
const vCode = (parts[0] || 1) * 10000 + (parts[1] || 0) * 100 + (parts[2] || 0);

const gradlePath = path.join(__dirname, '..', 'android', 'app', 'build.gradle');
let g = fs.readFileSync(gradlePath, 'utf8');
g = g.replace(/versionCode\s+\d+/, `versionCode ${vCode}`);
g = g.replace(/versionName\s+"[^"]+"/, `versionName "${ver}"`);

if (!g.includes('signingConfigs')) {
  const signingBlock = [
    '    signingConfigs {',
    '        release {',
    "            storeFile file(System.getenv('TIVO_KEYSTORE_PATH') ?: '../../tivo-release.jks')",
    "            storePassword System.getenv('STORE_PASS')",
    "            keyAlias System.getenv('ALIAS_NAME')",
    "            keyPassword System.getenv('ALIAS_PASS')",
    '        }',
    '    }',
    '    buildTypes {',
    '        release {',
    '            signingConfig signingConfigs.release',
  ].join('\n');
  g = g.replace(/buildTypes\s*\{\s*release\s*\{/, signingBlock);
}

if (!g.includes('androidx.credentials:credentials:')) {
  const credDeps = [
    'dependencies {',
    '    implementation "androidx.credentials:credentials:1.3.0"',
    '    implementation "androidx.credentials:credentials-play-services-auth:1.3.0"',
    '    implementation "com.google.android.libraries.identity.googleid:googleid:1.1.1"',
  ].join('\n');
  g = g.replace(/dependencies\s*\{/, credDeps);
}
fs.writeFileSync(gradlePath, g, 'utf8');

const manifestPath = path.join(__dirname, '..', 'android', 'app', 'src', 'main', 'AndroidManifest.xml');
if (fs.existsSync(manifestPath)) {
  let mf = fs.readFileSync(manifestPath, 'utf8');
  if (!mf.includes('android:scheme="tivoshop"')) {
    const deepLinkFilter = `
            <intent-filter>
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="tivoshop" android:host="auth" />
            </intent-filter>
        </activity>`;
    mf = mf.replace('</activity>', deepLinkFilter);
  }
  fs.writeFileSync(manifestPath, mf, 'utf8');
}

const stringsPath = path.join(__dirname, '..', 'android', 'app', 'src', 'main', 'res', 'values', 'strings.xml');
if (fs.existsSync(stringsPath)) {
  let st = fs.readFileSync(stringsPath, 'utf8');
  st = st.replace(/<string name="app_name">[^<]*<\/string>/, '<string name="app_name">TIVO SHOP</string>');
  st = st.replace(/<string name="title_activity_main">[^<]*<\/string>/, '<string name="title_activity_main">TIVO SHOP</string>');
  fs.writeFileSync(stringsPath, st, 'utf8');
}

const mainActPath = path.join(__dirname, '..', 'android', 'app', 'src', 'main', 'java', 'com', 'tivogamingshop', 'app', 'MainActivity.java');
if (fs.existsSync(mainActPath)) {
  const javaCode = `package com.tivogamingshop.app;

import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.os.CancellationSignal;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import androidx.annotation.NonNull;
import androidx.core.content.ContextCompat;
import androidx.credentials.Credential;
import androidx.credentials.CredentialManager;
import androidx.credentials.CredentialManagerCallback;
import androidx.credentials.CustomCredential;
import androidx.credentials.GetCredentialRequest;
import androidx.credentials.GetCredentialResponse;
import androidx.credentials.exceptions.GetCredentialException;
import com.getcapacitor.BridgeActivity;
import com.google.android.libraries.identity.googleid.GetGoogleIdOption;
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential;
import org.json.JSONObject;

public class MainActivity extends BridgeActivity {
    private static final String BASE_URL = "https://tcg-game-shop.onrender.com";

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        attachNativeBridge();
        handleAuthDeepLink(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleAuthDeepLink(intent);
    }

    private void attachNativeBridge() {
        WebView wv = getBridge() != null ? getBridge().getWebView() : null;
        if (wv != null) {
            wv.addJavascriptInterface(new TivoAuthBridge(), "TivoAndroid");
        }
    }

    private void evalJs(final String js) {
        runOnUiThread(() -> {
            WebView wv = getBridge() != null ? getBridge().getWebView() : null;
            if (wv != null) {
                wv.evaluateJavascript(js, null);
            }
        });
    }

    private void handleAuthDeepLink(Intent intent) {
        if (intent == null) return;
        Uri data = intent.getData();
        if (data == null) return;
        if ("tivoshop".equalsIgnoreCase(data.getScheme()) && "auth".equalsIgnoreCase(data.getHost())) {
            String token = data.getQueryParameter("token");
            if (token != null && !token.trim().isEmpty()) {
                final String target = BASE_URL + "/?apk_token=" + Uri.encode(token.trim());
                runOnUiThread(() -> {
                    WebView wv = getBridge() != null ? getBridge().getWebView() : null;
                    if (wv != null) {
                        wv.loadUrl(target);
                    }
                });
            }
        }
    }

    private void launchChromeUrl(String url) {
        String safeUrl = (url != null && url.startsWith("https://")) ? url : (BASE_URL + "/auth.html?apk_login=1");
        try {
            Intent chromeIntent = new Intent(Intent.ACTION_VIEW, Uri.parse(safeUrl));
            chromeIntent.setPackage("com.android.chrome");
            chromeIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(chromeIntent);
        } catch (Exception e) {
            try {
                Intent fallback = new Intent(Intent.ACTION_VIEW, Uri.parse(safeUrl));
                fallback.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                startActivity(fallback);
            } catch (Exception ignored) {}
        }
    }

    public class TivoAuthBridge {
        @JavascriptInterface
        public boolean isNativeApk() {
            return true;
        }

        @JavascriptInterface
        public void nativeGoogleSignIn(final String webClientId) {
            runOnUiThread(() -> {
                if (webClientId == null || webClientId.trim().isEmpty()) {
                    launchChromeUrl(BASE_URL + "/auth.html?apk_login=1");
                    return;
                }
                try {
                    CredentialManager cm = CredentialManager.create(MainActivity.this);
                    GetGoogleIdOption googleIdOption = new GetGoogleIdOption.Builder()
                            .setFilterByAuthorizedAccounts(false)
                            .setServerClientId(webClientId.trim())
                            .setAutoSelectEnabled(false)
                            .build();
                    GetCredentialRequest req = new GetCredentialRequest.Builder()
                            .addCredentialOption(googleIdOption)
                            .build();
                    cm.getCredentialAsync(
                            MainActivity.this,
                            req,
                            new CancellationSignal(),
                            ContextCompat.getMainExecutor(MainActivity.this),
                            new CredentialManagerCallback<GetCredentialResponse, GetCredentialException>() {
                                @Override
                                public void onResult(GetCredentialResponse result) {
                                    try {
                                        Credential cred = result.getCredential();
                                        if (cred instanceof CustomCredential &&
                                            GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL.equals(cred.getType())) {
                                            GoogleIdTokenCredential gCred = GoogleIdTokenCredential.createFrom(cred.getData());
                                            String idToken = gCred.getIdToken();
                                            String quoted = JSONObject.quote(idToken);
                                            evalJs("window.__onNativeGoogleIdToken && window.__onNativeGoogleIdToken(" + quoted + ");");
                                            return;
                                        }
                                    } catch (Exception ignored) {}
                                    launchChromeUrl(BASE_URL + "/auth.html?apk_login=1");
                                }

                                @Override
                                public void onError(@NonNull GetCredentialException e) {
                                    String msg = e.getMessage() != null ? e.getMessage().toLowerCase() : "";
                                    if (!msg.contains("cancel")) {
                                        launchChromeUrl(BASE_URL + "/auth.html?apk_login=1");
                                    }
                                }
                            }
                    );
                } catch (Exception ex) {
                    launchChromeUrl(BASE_URL + "/auth.html?apk_login=1");
                }
            });
        }

        @JavascriptInterface
        public void openChromeAuth(final String url) {
            runOnUiThread(() -> launchChromeUrl(url));
        }
    }

    @Override
    public void onBackPressed() {
        WebView webView = getBridge() != null ? getBridge().getWebView() : null;
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
        } else {
            super.onBackPressed();
        }
    }
}
`;
  fs.writeFileSync(mainActPath, javaCode, 'utf8');
}

console.log(`Configured TIVO SHOP v${ver} (code ${vCode}) with Native Android Credential Manager Google Picker + Chrome Fallback!`);
