const fs = require('fs');
const path = require('path');

const rootPkg = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'package.json'), 'utf8'));
const ver = String(rootPkg.version || '35.0.0').trim();
const parts = ver.split('.').map((n) => parseInt(n, 10) || 0);
const vCode = (parts[0] || 1) * 10000 + (parts[1] || 0) * 100 + (parts[2] || 0);

// 1. Configure Release Signing, Version, Chrome Custom Tabs & Credential Manager in build.gradle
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

// 2. AndroidManifest.xml: Deep Link + Camera/Mic + Media Read + Foreground MediaProjection Service!
const manifestPath = path.join(__dirname, '..', 'android', 'app', 'src', 'main', 'AndroidManifest.xml');
if (fs.existsSync(manifestPath)) {
  let mf = fs.readFileSync(manifestPath, 'utf8');
  if (!mf.includes('android.permission.FOREGROUND_SERVICE_MEDIA_PROJECTION')) {
    const perms = [
      '    <uses-permission android:name="android.permission.CAMERA" />',
      '    <uses-permission android:name="android.permission.RECORD_AUDIO" />',
      '    <uses-permission android:name="android.permission.MODIFY_AUDIO_SETTINGS" />',
      '    <uses-permission android:name="android.permission.READ_MEDIA_IMAGES" />',
      '    <uses-permission android:name="android.permission.READ_MEDIA_VIDEO" />',
      '    <uses-permission android:name="android.permission.READ_EXTERNAL_STORAGE" android:maxSdkVersion="32" />',
      '    <uses-permission android:name="android.permission.FOREGROUND_SERVICE" />',
      '    <uses-permission android:name="android.permission.FOREGROUND_SERVICE_MEDIA_PROJECTION" />',
      '    <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />',
      '    <uses-feature android:name="android.hardware.camera" android:required="false" />',
      '<application',
    ].join('\n');
    mf = mf.replace('<application', perms);
  }
  if (!mf.includes('TivoScreenCaptureService')) {
    const svcXml = [
      '        <service',
      '            android:name=".TivoScreenCaptureService"',
      '            android:exported="false"',
      '            android:foregroundServiceType="mediaProjection" />',
      '    </application>',
    ].join('\n');
    mf = mf.replace('</application>', svcXml);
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

// 4. Write TivoScreenCaptureService.java (Real Android Outer-Screen Capture Service, Android 10-14 API 34 Safe!)
const javaDir = path.join(__dirname, '..', 'android', 'app', 'src', 'main', 'java', 'com', 'tivogamingshop', 'app');
if (fs.existsSync(javaDir)) {
  const svcCode = `package com.tivogamingshop.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.graphics.Bitmap;
import android.graphics.PixelFormat;
import android.hardware.display.DisplayManager;
import android.hardware.display.VirtualDisplay;
import android.media.Image;
import android.media.ImageReader;
import android.media.projection.MediaProjection;
import android.media.projection.MediaProjectionManager;
import android.os.Build;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.IBinder;
import android.util.Base64;
import android.util.DisplayMetrics;
import android.view.WindowManager;
import androidx.core.app.NotificationCompat;
import java.io.ByteArrayOutputStream;
import java.nio.ByteBuffer;

public class TivoScreenCaptureService extends Service {
    public static final String ACTION_START = "com.tivogamingshop.app.SCREEN_START";
    public static final String ACTION_STOP = "com.tivogamingshop.app.SCREEN_STOP";
    public static final String EXTRA_CODE = "resultCode";
    public static final String EXTRA_DATA = "resultData";
    private static final String CHANNEL_ID = "tivo_screen_live";
    private static final int NOTIF_ID = 9901;

    private MediaProjection projection;
    private VirtualDisplay virtualDisplay;
    private ImageReader imageReader;
    private HandlerThread workerThread;
    private Handler workerHandler;
    private long lastFrameMs = 0L;

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent == null || ACTION_STOP.equals(intent.getAction())) {
            stopCapture();
            stopSelf();
            return START_NOT_STICKY;
        }

        if (ACTION_START.equals(intent.getAction())) {
            int resultCode = intent.getIntExtra(EXTRA_CODE, 0);
            Intent resultData = intent.getParcelableExtra(EXTRA_DATA);
            if (resultData == null) {
                MainActivity.notifyScreenStatus("error", "Screen permission data missing");
                stopSelf();
                return START_NOT_STICKY;
            }
            startForegroundNotice();
            startCapture(resultCode, resultData);
        }
        return START_NOT_STICKY;
    }

    private void startForegroundNotice() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel ch = new NotificationChannel(CHANNEL_ID, "TIVO Live Screen", NotificationManager.IMPORTANCE_LOW);
            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) nm.createNotificationChannel(ch);
        }
        Notification notif = new NotificationCompat.Builder(this, CHANNEL_ID)
                .setContentTitle("TIVO SHOP Live Studio")
                .setContentText("ဖုန်းစခရင် HD တိုက်ရိုက်ဖမ်းယူနေပါသည်")
                .setSmallIcon(android.R.drawable.presence_video_online)
                .setOngoing(true)
                .build();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            startForeground(NOTIF_ID, notif, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION);
        } else {
            startForeground(NOTIF_ID, notif);
        }
    }

    private void startCapture(int resultCode, Intent resultData) {
        stopCapture();
        try {
            MediaProjectionManager mpm = (MediaProjectionManager) getSystemService(Context.MEDIA_PROJECTION_SERVICE);
            if (mpm == null) {
                MainActivity.notifyScreenStatus("error", "MediaProjection unavailable");
                stopSelf();
                return;
            }
            projection = mpm.getMediaProjection(resultCode, resultData);
            if (projection == null) {
                MainActivity.notifyScreenStatus("error", "MediaProjection denied");
                stopSelf();
                return;
            }

            workerThread = new HandlerThread("TivoScreenCap");
            workerThread.start();
            workerHandler = new Handler(workerThread.getLooper());

            projection.registerCallback(new MediaProjection.Callback() {
                @Override
                public void onStop() {
                    stopCapture();
                    stopSelf();
                }
            }, workerHandler);

            DisplayMetrics dm = new DisplayMetrics();
            WindowManager wm = (WindowManager) getSystemService(Context.WINDOW_SERVICE);
            if (wm != null && wm.getDefaultDisplay() != null) {
                wm.getDefaultDisplay().getRealMetrics(dm);
            } else {
                dm = getResources().getDisplayMetrics();
            }

            int srcW = Math.max(360, dm.widthPixels);
            int srcH = Math.max(360, dm.heightPixels);
            float scale = Math.min(1.0f, 960.0f / (float) Math.max(srcW, srcH));
            final int capW = Math.max(320, ((int) (srcW * scale)) & ~1);
            final int capH = Math.max(320, ((int) (srcH * scale)) & ~1);
            int density = dm.densityDpi > 0 ? dm.densityDpi : 320;

            imageReader = ImageReader.newInstance(capW, capH, PixelFormat.RGBA_8888, 2);
            imageReader.setOnImageAvailableListener(reader -> {
                Image img = null;
                try {
                    img = reader.acquireLatestImage();
                    if (img == null) return;
                    long now = System.currentTimeMillis();
                    if (now - lastFrameMs < 66L) return;
                    lastFrameMs = now;

                    Image.Plane[] planes = img.getPlanes();
                    if (planes == null || planes.length == 0) return;
                    ByteBuffer buf = planes[0].getBuffer();
                    int pixelStride = planes[0].getPixelStride();
                    int rowStride = planes[0].getRowStride();
                    int rowPadding = rowStride - pixelStride * capW;

                    Bitmap fullBmp = Bitmap.createBitmap(capW + rowPadding / pixelStride, capH, Bitmap.Config.ARGB_8888);
                    fullBmp.copyPixelsFromBuffer(buf);
                    Bitmap cropped = Bitmap.createBitmap(fullBmp, 0, 0, capW, capH);
                    fullBmp.recycle();

                    ByteArrayOutputStream baos = new ByteArrayOutputStream();
                    cropped.compress(Bitmap.CompressFormat.JPEG, 72, baos);
                    cropped.recycle();
                    String b64 = Base64.encodeToString(baos.toByteArray(), Base64.NO_WRAP);
                    MainActivity.dispatchNativeScreenFrame("data:image/jpeg;base64," + b64);
                } catch (Exception ignored) {
                } finally {
                    if (img != null) {
                        try { img.close(); } catch (Exception ignored) {}
                    }
                }
            }, workerHandler);

            virtualDisplay = projection.createVirtualDisplay(
                    "TivoScreenLive",
                    capW,
                    capH,
                    density,
                    DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR,
                    imageReader.getSurface(),
                    null,
                    workerHandler
            );
            MainActivity.isScreenCapturing = true;
            MainActivity.notifyScreenStatus("started", "OK");
        } catch (Exception e) {
            MainActivity.notifyScreenStatus("error", e.getMessage() != null ? e.getMessage() : "Capture failed");
            stopCapture();
            stopSelf();
        }
    }

    private void stopCapture() {
        MainActivity.isScreenCapturing = false;
        try { if (virtualDisplay != null) virtualDisplay.release(); } catch (Exception ignored) {}
        virtualDisplay = null;
        try { if (imageReader != null) imageReader.close(); } catch (Exception ignored) {}
        imageReader = null;
        try { if (projection != null) projection.stop(); } catch (Exception ignored) {}
        projection = null;
        try { if (workerThread != null) workerThread.quitSafely(); } catch (Exception ignored) {}
        workerThread = null;
        workerHandler = null;
    }

    @Override
    public void onDestroy() {
        stopCapture();
        MainActivity.notifyScreenStatus("stopped", "Screen capture stopped");
        super.onDestroy();
    }
}
`;
  fs.writeFileSync(path.join(javaDir, 'TivoScreenCaptureService.java'), svcCode, 'utf8');

  // 5. MainActivity.java with Native Screen Capture Bridge + WebView Background Keep-Alive!
  const mainActCode = `package com.tivogamingshop.app;

import android.Manifest;
import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.media.projection.MediaProjectionManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.CancellationSignal;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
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
import com.getcapacitor.BridgeWebChromeClient;
import com.google.android.libraries.identity.googleid.GetGoogleIdOption;
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential;
import java.util.List;
import org.json.JSONObject;

public class MainActivity extends BridgeActivity {
    private static final String BASE_URL = "https://tcg-game-shop.onrender.com";
    private static final int REQ_SCREEN_CAPTURE = 4421;
    public static volatile boolean isScreenCapturing = false;
    private static volatile MainActivity activeInstance = null;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        activeInstance = this;
        attachNativeBridge();
        handleAuthDeepLink(getIntent());
    }

    @Override
    public void onPause() {
        super.onPause();
        // Keep WebView & WebRTC live canvas running when user minimizes APK to play MLBB/PUBG!
        if (isScreenCapturing) {
            try {
                WebView wv = getBridge() != null ? getBridge().getWebView() : null;
                if (wv != null) {
                    wv.onResume();
                    wv.resumeTimers();
                }
            } catch (Exception ignored) {}
        }
    }

    @Override
    public void onDestroy() {
        if (activeInstance == this) activeInstance = null;
        super.onDestroy();
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleAuthDeepLink(intent);
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == REQ_SCREEN_CAPTURE) {
            if (resultCode == Activity.RESULT_OK && data != null) {
                Intent svc = new Intent(this, TivoScreenCaptureService.class);
                svc.setAction(TivoScreenCaptureService.ACTION_START);
                svc.putExtra(TivoScreenCaptureService.EXTRA_CODE, resultCode);
                svc.putExtra(TivoScreenCaptureService.EXTRA_DATA, data);
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    startForegroundService(svc);
                } else {
                    startService(svc);
                }
            } else {
                notifyScreenStatus("error", "စခရင်ဖမ်းယူခွင့် ပယ်ဖျက်လိုက်ပါသည်");
            }
        }
    }

    public static void dispatchNativeScreenFrame(final String dataUrl) {
        final MainActivity act = activeInstance;
        if (act == null || dataUrl == null) return;
        act.evalJs("window.__onNativeScreenFrame && window.__onNativeScreenFrame(" + JSONObject.quote(dataUrl) + ");");
    }

    public static void notifyScreenStatus(final String status, final String msg) {
        final MainActivity act = activeInstance;
        if (act == null) return;
        act.evalJs("window.__onNativeScreenStatus && window.__onNativeScreenStatus(" + JSONObject.quote(status) + "," + JSONObject.quote(msg != null ? msg : "") + ");");
    }

    private void attachNativeBridge() {
        WebView wv = getBridge() != null ? getBridge().getWebView() : null;
        if (wv != null) {
            wv.addJavascriptInterface(new TivoAuthBridge(), "TivoAndroid");
            wv.setWebChromeClient(new BridgeWebChromeClient(getBridge()) {
                @Override
                public void onPermissionRequest(final PermissionRequest request) {
                    runOnUiThread(() -> {
                        try {
                            if (ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED
                                || ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
                                ActivityCompat.requestPermissions(MainActivity.this, new String[]{Manifest.permission.CAMERA, Manifest.permission.RECORD_AUDIO}, 1001);
                            }
                            request.grant(request.getResources());
                        } catch (Exception ignored) {
                            super.onPermissionRequest(request);
                        }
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
                    if (wv != null) wv.loadUrl(target);
                });
            }
        }
    }

    private void launchInAppAuthTab(String url) {
        String safeUrl = (url != null && url.startsWith("https://")) ? url : (BASE_URL + "/auth.html?apk_login=1");
        try {
            CustomTabColorSchemeParams darkParams = new CustomTabColorSchemeParams.Builder()
                    .setToolbarColor(Color.parseColor("#0A131C"))
                    .setNavigationBarColor(Color.parseColor("#0A131C"))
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
                        String hash = first.substring(1).replace("/", "").trim();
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
        public void startPhoneScreenCapture() {
            runOnUiThread(() -> {
                try {
                    MediaProjectionManager mpm = (MediaProjectionManager) getSystemService(Context.MEDIA_PROJECTION_SERVICE);
                    if (mpm == null) {
                        notifyScreenStatus("error", "MediaProjection unavailable");
                        return;
                    }
                    startActivityForResult(mpm.createScreenCaptureIntent(), REQ_SCREEN_CAPTURE);
                } catch (Exception e) {
                    notifyScreenStatus("error", e.getMessage() != null ? e.getMessage() : "Screen capture error");
                }
            });
        }

        @JavascriptInterface
        public void stopPhoneScreenCapture() {
            runOnUiThread(() -> {
                try {
                    Intent svc = new Intent(MainActivity.this, TivoScreenCaptureService.class);
                    svc.setAction(TivoScreenCaptureService.ACTION_STOP);
                    startService(svc);
                } catch (Exception ignored) {}
            });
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
  fs.writeFileSync(path.join(javaDir, 'MainActivity.java'), mainActCode, 'utf8');
}

console.log(`Configured TIVO SHOP v${ver} (code ${vCode}) with Native Android Outer-Screen Capture (MediaProjection API 34) + Interactive Studio!`);
