# TCG Game Shop v3.0 — Real Official Publisher Logos & Currencies Edition

## ပါဝင်သော Official Auto-Asset Fetcher (`scripts/sync-official-assets.js`)
`npm install` (သို့မဟုတ် `npm run sync-assets`) run လိုက်သည်နှင့် တကယ့် Official Store & CDN များမှ Logo အစစ်များကို အလိုအလျောက် ဒေါင်းလုဒ်ဆွဲ၍ `public/assets/images/` ထဲတွင် သိမ်းဆည်းပေးပါသည်:
- **Mobile Legends: Bang Bang** (`com.mobile.legends` / App Store `1160056295`)
- **PUBG Mobile** (`com.tencent.ig` / App Store `1330123889`)
- **Garena Free Fire** (`com.dts.freefireth` / App Store `1300146617`)
- **KBZPay** (`com.kbzbank.kpaycustomer` / App Store `1398852297`)
- **WavePay** (`mm.com.wavemoney.wavepay` / App Store `1439175549`)
- **AYA Pay** (`com.ayaplus.subscriber` / App Store `1485836756`)
- **CB Pay** (`com.cbbank.cbmbanking` / App Store `1333054033`)
- **MLBB Diamonds (Single / Small / Medium / Large), Weekly Diamond Pass, PUBG Mobile UC, Free Fire Diamonds** (Codashop Official CDN / Midasbuy Official CDN / Official Game Wikis)

ထို့အပြင် `/admin.html` -> **Official Logos** Tab မှတစ်ဆင့် 1-Click Re-Sync လုပ်နိုင်သလို မိမိဖုန်းထဲမှ Official PNG တိုက်ရိုက် Upload လုပ်၍လည်း ပြောင်းနိုင်ပါသည်။

## Termux မှ GitHub & Render သို့ Update တင်နည်း
```bash
unzip -o ~/storage/downloads/tcg-game-shop-v3.zip -d ~
rm -rf ~/tcg-game-shop/public ~/tcg-game-shop/services ~/tcg-game-shop/scripts
cp -r ~/tcg-game-shop-v3/* ~/tcg-game-shop/
cd ~/tcg-game-shop
npm run sync-assets
git add -A
git commit -m "v3: Real official game, bank, diamond and UC logos"
git push origin main
```
