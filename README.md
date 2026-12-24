# TCG Game Shop — Full-Stack Gaming Top-Up & Live Esports Platform

Mobile Legends: Bang Bang, PUBG Mobile နှင့် Free Fire 24/7 Game Top-Up Store၊ Esports Live Arena (1v1 / 2v2 / 3v3 / 5v5 Dynamic Scoreboard + Real-time Live Chat)၊ Game Highlights & News၊ User Profile နှင့် Admin Control Center အားလုံးကို သီးသန့်စာမျက်နှာတစ်ခုချင်းစီ ခွဲထုတ်တည်ဆောက်ထားသော Full-Stack Web Application ဖြစ်ပါသည်။

## ပါဝင်သော သီးသန့် Screen များ
1. **`/` (`index.html`) — Top-Up Store:** MLBB, PUBG, Free Fire ဂိမ်းရွေးချယ်ခြင်း၊ Game ID / Server ID စစ်ဆေးခြင်း၊ Diamond / UC Package ရွေးချယ်ခြင်း၊ KBZPay / WavePay / AYA Pay / CB Pay ဘဏ်နံပါတ်ပြသခြင်းနှင့် ပြေစာအတု/ပြေစာအဟောင်း ပယ်ချသော Strict Verification စနစ်။
2. **`/live.html` — TCG Live Arena:** Mobile Legends / PUBG Live Stream Player (HLS `.m3u8` / Embed)၊ တကယ့်ကြည့်ရှုသူအရေအတွက် (Socket.IO)၊ သပ်ရပ်သော Team Logo + Name (`1 : 0`) Scoreboard၊ အောက်ဘက် Sponsor/Ad Banner၊ Like နှင့် မြန်မာ/English Live Comment + Report စနစ်။
3. **`/highlights.html` — Highlights & Esports News:** Game Highlight ဗီဒီယိုများနှင့် ပြိုင်ပွဲသတင်းများ။
4. **`/profile.html` — Member Profile:** ဓာတ်ပုံ၊ အမည်၊ ဖုန်းနံပါတ်၊ TCG Member ID နှင့် Saved Game IDs သိမ်းဆည်းခြင်း။
5. **`/admin.html` — Admin Control Center (Default PIN: `25092026`):** Slip စစ်ဆေးပြီး Approve & Auto-Send / Reject Fake လုပ်ခြင်း၊ Live လွှင့်ခြင်းနှင့် Score `+1/-1` ထိန်းချုပ်ခြင်း၊ 22-Hour Timeout / Permanent Ban ပေးခြင်း၊ Highlights/News တင်ခြင်းနှင့် ဘဏ်နံပါတ်များ ပြင်ဆင်ခြင်း။

---

## Termux (Android) တွင် ချက်ချင်း Run နည်း

```bash
unzip tcg-game-shop.zip
cd tcg-game-shop
cp .env.example .env
npm install
npm start
```

Browser တွင် ဖွင့်ကြည့်ရန်:
- Main Store: `http://localhost:3000`
- Live Arena: `http://localhost:3000/live.html`
- Admin Panel: `http://localhost:3000/admin.html` (Default PIN: `25092026`)

---

## GitHub နှင့် Render တွင် Live တင်နည်း

1. GitHub Repository အသစ်တစ်ခု ဖန်တီးပြီး Push တင်ပါ:
```bash
git init
git add .
git commit -m "Initial TCG Game Shop release"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/tcg-game-shop.git
git push -u origin main
```
2. **Render.com** တွင် `New +` -> `Web Service` -> GitHub repo ကို ရွေးပါ။
   - Build Command: `npm install`
   - Start Command: `npm start`
   - Environment Variable ထဲတွင် `ADMIN_PIN` ကို မိမိစိတ်ကြိုက် ပြောင်းထည့်ပါ။

---

## Mobile Legends ဖုန်း Screen ကို Website တွင် တိုက်ရိုက် Live လွှင့်နည်း

1. ဖုန်းတွင် **PRISM Live Studio** သို့မဟုတ် ကွန်ပျူတာတွင် **OBS Studio** ကို ဖွင့်ပြီး Mobile Legends Screen ကို ဖမ်းပါ။
2. **Cloudflare Stream / Mux / Livepeer** (သို့မဟုတ် YouTube Live) သို့ RTMP ဖြင့် လွှင့်ပါ။
3. ရရှိလာသော **HLS Playback URL (`.m3u8`)** သို့မဟုတ် **YouTube Embed URL** ကို `/admin.html` -> `Live Broadcast & Scoreboard` ထဲတွင် ထည့်ပြီး Team Logo နှစ်ခု၊ နာမည်နှစ်ခု ထည့်ကာ **GO LIVE** နှိပ်လိုက်သည်နှင့် Website ၏ `/live.html` တွင် တိုက်ရိုက်ပေါ်လာပါမည်။

---

## တကယ့် Auto Top-Up Supplier API ချိတ်ဆက်နည်း
`.env` ဖိုင်ထဲတွင်:
```env
SUPPLIER_MODE=live_api
SUPPLIER_API_URL=https://api.your-supplier.com/v1/topup
SUPPLIER_API_KEY=your_key
```
ထည့်သွင်းပေးရုံဖြင့် Admin က ဘဏ်ငွေဝင်ကြောင်း Approve နှိပ်သည်နှင့် (သို့မဟုတ် Bank Webhook မှ ငွေဝင်ကြောင်း အတည်ပြုသည်နှင့်) `services/topupSupplier.js` မှတစ်ဆင့် ဂိမ်းအကောင့်ထဲ Diamond/UC အလိုအလျောက် ပို့ဆောင်ပေးပါမည်။
