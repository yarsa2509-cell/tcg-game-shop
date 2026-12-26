# TCG Game Shop v4.0 — Full Enterprise Edition

## v4.0 တွင် ပါဝင်သော စနစ်အပြည့်အစုံ
1. **Top-Up Store (`/`) & Finance/Pricing Control:** MLBB, PUBG, Free Fire Official Logos (ပုံအရွယ်အစားအညီအမျှ Uniform Containment)၊ Discount % ဈေးလျှော့စနစ်၊ Admin မှ ဈေးနှုန်းနှင့် လျှော့ဈေးရာခိုင်နှုန်း ချက်ချင်းထိန်းချုပ်နိုင်မှု၊ Smile.One / Digiflazz / MooGold / Custom Real Top-Up Supplier API Adapter များ။
2. **Conditional Tournaments (`/tournaments.html`):** Admin မှ ပြိုင်ပွဲပိုစတာနှင့် ဆုကြေး ကြေညာချက်တင်မှသာ အောက်တွင် စာရင်းပေးသွင်းဖောင် ပေါ်လာမည်။ Squad Logo, SQ Name, Leader Telegram `@username`, Phone, Player Photos, Entry Fee Slip, တရားဝင်ဖော်ပြမည်ဖြစ်ကြောင်း ကြေညာချက်နှင့် **၁၀ မိနစ်ထက် နောက်ကျပါက Auto Lose** စည်းကမ်းချက်များ အပြည့်အစုံ ပါဝင်သည်။
3. **Live Arena (`/live.html`), 2-Phone Control & Multistreaming:** YouTube Live, Facebook Live, TikTok Live, HLS `.m3u8` တို့ကို Website ထဲ ယူလွှင့်နိုင်သလို Admin ဘက်မှ ဖုန်း ၂ လုံး Pair ချိတ်ပြီး ထိန်းချုပ်နိုင်ခြင်းနှင့် YouTube / Facebook / TikTok RTMP Multistream Relay လွှင့်ထုတ်နိုင်ခြင်း။ TikTok / Messenger / Telegram / Facebook တကယ် Share နိုင်သော Share Sheet ပါဝင်သည်။
4. **Background Push Notifications (App/Website ပိတ်ထားလည်း ရရှိမည်):** Web Push API + Service Worker (`sw.js`) ဖြင့် ဖုန်းဘာသာစကား (`my` / `en` / `th`) အလိုက် Live, Order, Tournament နှင့် Admin Alert များ ပို့ပေးပြီး Profile Settings တွင် အပိတ်/အဖွင့် ထိန်းချုပ်နိုင်သည်။
5. **Real Auth (`/auth.html`) & Profile Settings (`/profile.html`):** Gmail + Password (`bcryptjs`), Google Sign-In, 90-Day Persistent Session (Logout မထွက်မချင်း ထပ်ခါထပ်ခါ Login ဝင်စရာမလို)၊ Password Change။
6. **Messenger-Style Help & Support (`/support.html`) + Groq AI:** Groq AI (`llama-3.3-70b-versatile`) မှ Website အကြောင်း အကုန်သိပြီး Auto ဖြေပေးကာ အရေးကြီးပြဿနာများကို Admin ထံ ချက်ချင်း Escalate + Push Notification အချက်ပေးမည်။

## Termux မှ GitHub & Render သို့ Update တင်နည်း
```bash
unzip -o ~/storage/downloads/tcg-game-shop-v4.zip -d ~
rm -rf ~/tcg-game-shop/public ~/tcg-game-shop/services ~/tcg-game-shop/scripts
cp -r ~/tcg-game-shop-v4/* ~/tcg-game-shop/
cd ~/tcg-game-shop
npm install
npm run sync-assets
git add -A
git commit -m "v4.0: Tournaments, Pricing/Discounts, Groq AI Support, Auth, Web Push, 2-Phone & Multi-Live"
git push origin main
```
