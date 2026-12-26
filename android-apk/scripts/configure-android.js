const fs = require('fs');
const path = require('path');

const rootPkg = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'package.json'), 'utf8'));
const ver = String(rootPkg.version || '23.0.0').trim();
const parts = ver.split('.').map((n) => parseInt(n, 10) || 0);
const vCode = (parts[0] || 1) * 10000 + (parts[1] || 0) * 100 + (parts[2] || 0);

// 1. Configure Release Signing, Version, Android Credential Manager & Chrome Custom Tabs in build.gradle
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

if (!g.includes('androidx.browser:browser:')) {
  const deps = [
    'dependencies {',
    '    implementation "androidx.browser:browser:1.8.0"',
    '    implementation "androidx.credentials:credentials:1.3.0"',
    '    implementation "androidx.credentials:credentials-play-services-auth:1.3.0"',
    '    implementation "com.google.android.libraries.identity.googleid:googleid:1.1.1"',
  ].join('\n');
  g = g.replace(/dependencies\s*\{/, deps);
}
fs.writeFileSync(gradlePath, g, 'utf8');

// 2. AndroidManifest.xml: Deep Link `tivoshop://auth` + Camera/Mic permissions for Admin Live Broadcast
const manifestPath = path.join(__dirname, '..', 'android', 'app', 'src', 'main', 'AndroidManifest.xml');
if (fs.existsSync(manifestPath)) {
  let mf = fs.readFileSync(manifestPath, 'utf8');
  if (!mf.includes('android.permission.CAMERA')) {
    const perms = [
      '    <uses-permission android:name="android.permission.CAMERA" />',
      '    <uses-permission android:name="android.permission.RECORD_AUDIO" />',
      '    <uses-permission android:name="android.permission.MODIFY_AUDIO_SETTINGS" />',
      '    <uses-feature android:name="android.hardware.camera" android:required="false" />',
      '<application',
    ].join('\n');
    mf = mf.replace('<application', perms);
  }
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

// 3. Official App Name "TIVO SHOP"
const stringsPath = path.join(__dirname, '..', 'android', 'app', 'src', 'main', 'res', 'values', 'strings.xml');
if (fs.existsSync(stringsPath)) {
  let st = fs.readFileSync(stringsPath, 'utf8');
  st = st.replace(/<string name="app_name">[^<]*<\/string>/, '<string name="app_name">TIVO SHOP</string>');
  st = st.replace(/<string name="title_activity_main">[^<]*<\/string>/, '<string name="title_activity_main">TIVO SHOP</string>');
  fs.writeFileSync(stringsPath, st, 'utf8');
}

// 4. MainActivity.java:
//    - Credential Manager Native Google Account Picker + In-App Chrome Custom Tabs fallback (NEVER leaves app!)
//    - Direct Telegram Deep-Link Router (tg://join?invite=HASH & tg://resolve?domain=USER) -> opens exact Group/Admin!
//    - Camera & Mic runtime permission bridge for Admin Live Broadcast
const mainActPath = path.join(__dirname, '..', 'android', 'app', 'src', 'main', 'java', 'com', 'tivogamingshop', 'app', 'MainActivity.java');
if (fs.existsSync(mainActPath)) {
  const javaCode = `package com.tivogamingshop.app;

import android.Manifest;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.os.CancellationSignal;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.WebChromeClient;
import android.webkit.WebView;
import androidx.annotation.NonNull;
import androidx.browser.customtabs.CustomTabColorSchemeParams;
import androidx.browser.customtabs.CustomTabsIntent;
import androidx.core.app.ActivityCompat;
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
import java.util.List;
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
            wv.setWebChromeClient(new WebChromeClient() {
                @Override
                public void onPermissionRequest(final PermissionRequest request) {
                    runOnUiThread(() -> {
                        try {
                            if (ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED
                                || ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
                                ActivityCompat.requestPermissions(MainActivity.this, new String[]{Manifest.permission.CAMERA, Manifest.permission.RECORD_AUDIO}, 1001);
                            }
                            request.grant(request.getResources());
                        } catch (Exception ignored) {}
                    });
                }
            });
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

    // Opens In-App Chrome Custom Tab overlay (stays visually inside TIVO SHOP, shares phone Gmail accounts!)
    private void launchInAppAuthTab(String url) {
        String safeUrl = (url != null && url.startsWith("https://")) ? url : (BASE_URL + "/auth.html?apk_login=1");
        try {
            CustomTabColorSchemeParams darkParams = new CustomTabColorSchemeParams.Builder()
                    .setToolbarColor(Color.parseColor("#0A0E16"))
                    .setNavigationBarColor(Color.parseColor("#0A0E16"))
                    .build();
            CustomTabsIntent customTabs = new CustomTabsIntent.Builder()
                    .setDefaultColorSchemeParams(darkParams)
                    .setShowTitle(false)
                    .setShareState(CustomTabsIntent.SHARE_STATE_OFF)
                    .build();
            customTabs.intent.setPackage("com.android.chrome");
            customTabs.launchUrl(MainActivity.this, Uri.parse(safeUrl));
        } catch (Exception e) {
            try {
                Intent fallback = new Intent(Intent.ACTION_VIEW, Uri.parse(safeUrl));
                fallback.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                startActivity(fallback);
            } catch (Exception ignored) {}
        }
    }

    // Smart Direct External & Telegram Group/Admin Deep-Link Launcher (NEVER lands on Telegram home screen!)
    private void openExternalSmart(String rawUrl) {
        if (rawUrl == null || rawUrl.trim().isEmpty()) return;
        String url = rawUrl.trim();
        try {
            Uri parsed = Uri.parse(url);
            String host = parsed.getHost() != null ? parsed.getHost().toLowerCase() : "";
            if (host.equals("t.me") || host.equals("www.t.me") || host.equals("telegram.me") || host.equals("www.telegram.me") || host.equals("telegram.dog")) {
                List<String> segs = parsed.getPathSegments();
                if (segs != null && !segs.isEmpty()) {
                    String first = segs.get(0);
                    if (first.startsWith("+") && first.length() > 1) {
                        String hash = first.substring(1);
                        try {
                            Intent tgInv = new Intent(Intent.ACTION_VIEW, Uri.parse("tg://join?invite=" + Uri.encode(hash)));
                            tgInv.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                            startActivity(tgInv);
                            return;
                        } catch (Exception ignored) {}
                    } else if (first.equalsIgnoreCase("joinchat") && segs.size() >= 2) {
                        String hash = segs.get(1);
                        try {
                            Intent tgInv = new Intent(Intent.ACTION_VIEW, Uri.parse("tg://join?invite=" + Uri.encode(hash)));
                            tgInv.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                            startActivity(tgInv);
                            return;
                        } catch (Exception ignored) {}
                    } else if (first.length() >= 3) {
                        String post = (segs.size() >= 2 && segs.get(1).matches("[0-9]+")) ? segs.get(1) : null;
                        String tgDeep = "tg://resolve?domain=" + Uri.encode(first) + (post != null ? "&post=" + post : "");
                        try {
                            Intent tgPub = new Intent(Intent.ACTION_VIEW, Uri.parse(tgDeep));
                            tgPub.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                            startActivity(tgPub);
                            return;
                        } catch (Exception ignored) {}
                    }
                }
            }
            Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(intent);
        } catch (Exception ignored) {}
    }

    public class TivoAuthBridge {
        @JavascriptInterface
        public boolean isNativeApk() {
            return true;
        }

        @JavascriptInterface
        public void openExternalUrl(final String url) {
            runOnUiThread(() -> openExternalSmart(url));
        }

        @JavascriptInterface
        public void nativeGoogleSignIn(final String webClientId) {
            runOnUiThread(() -> {
                if (webClientId == null || webClientId.trim().isEmpty()) {
                    launchInAppAuthTab(BASE_URL + "/auth.html?apk_login=1");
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
                                    launchInAppAuthTab(BASE_URL + "/auth.html?apk_login=1");
                                }

                                @Override
                                public void onError(@NonNull GetCredentialException e) {
                                    String msg = e.getMessage() != null ? e.getMessage().toLowerCase() : "";
                                    if (!msg.contains("cancel")) {
                                        launchInAppAuthTab(BASE_URL + "/auth.html?apk_login=1");
                                    }
                                }
                            }
                    );
                } catch (Exception ex) {
                    launchInAppAuthTab(BASE_URL + "/auth.html?apk_login=1");
                }
            });
        }

        @JavascriptInterface
        public void openChromeAuth(final String url) {
            runOnUiThread(() -> launchInAppAuthTab(url));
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

console.log(`Configured TIVO SHOP v${ver} (code ${vCode}) with In-App Custom Tabs, Native Google Picker, Direct Telegram Deep-Link Router & Camera/Mic Live permissions!`);
