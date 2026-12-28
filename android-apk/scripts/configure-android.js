const fs = require('fs');
const path = require('path');
const bgPath = path.join(__dirname, '..', 'android', 'app', 'build.gradle');
if (fs.existsSync(bgPath)) {
  let g = fs.readFileSync(bgPath, 'utf8');
  g = g.replace(/versionName\s+"[^"]+"/, 'versionName "46.0.0"').replace(/versionCode\s+\d+/, 'versionCode 4600');
  if (process.env.TIVO_KEYSTORE_PATH && !g.includes('signingConfigs')) {
    const signBlock = `
    signingConfigs {
        release {
            storeFile file(System.getenv("TIVO_KEYSTORE_PATH"))
            storePassword System.getenv("STORE_PASS")
            keyAlias System.getenv("ALIAS_NAME")
            keyPassword System.getenv("ALIAS_PASS")
        }
    }
    buildTypes {
        release {
            signingConfig signingConfigs.release`;
    g = g.replace(/buildTypes\s*\{\s*release\s*\{/, signBlock);
  }
  fs.writeFileSync(bgPath, g, 'utf8');
}
console.log('[OK] Android Gradle configured for v46.0.0');
