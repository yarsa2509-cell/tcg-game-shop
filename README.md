# TIVO SHOP, TIVO STUDIO & TIVO ADMIN v46.0.0

Clean, zero-duplication, production-ready full-stack ecosystem:
- **TIVO SHOP (`/`)**: Game & AI Store, Wallet, Unified YouTube/TikTok Live Viewer with Tap-to-Heart & Dual-Payment Live Gifts (Wallet / Bank Slip), Arena Tournaments, Single-Step Google Auth, Play Store-style Web-only Shop APK Installer.
- **TIVO STUDIO (`/studio.html`)**: Separated Creator Accounts (`ST-XXXXXX`), All-in-One Live Broadcast Console (9:16 & 16:9, 480p–1080p60 WebRTC, Universal Drag/Resize Scoreboard + Real Team A/B Logos + Winner Banner + Custom Logo + Ticker, Pro Audio Mixer, Dual-Phone Link, Inline Live Chat + Ban/Pin, Live Gift Canvas Alert + TTS, Local Recording, Play Store-style Web-only Studio APK Installer).
- **TIVO ADMIN (`/admin.html`)**: High-Security Zero Auto-Login (Volatile RAM PIN + Idle Auto-Lock), Separated Workspaces (`SHOP` / `STUDIO` / `GLOBAL`), Google-Style Ads Manager, Real Server-Side Geo/Country/Region Blocking (HTTP 451 + Socket.IO), Zero-ID High-Security Blue Mark Review Queue, Live Gift Bank Slip Approval, Updates & Backup.

## Run Locally / Render
```bash
npm install
npm start
```
Default Admin PIN: `25092004` (override via `ADMIN_PIN` environment variable).
