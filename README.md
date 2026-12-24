# TCG Game Shop v2.0 — Enterprise Responsive Edition

Showcase UI ဒီဇိုင်း ၄ ခုလုံးအတိုင်း (Royal Blue + Luxury Carbon Gold dual-theme Store၊ TCG Live Arena နှင့် User နှင့် လုံးဝသီးခြားခွဲထားသော TCG Admin Center) ဖုန်း၊ Tablet၊ Laptop နှင့် PC စခရင်တိုင်းအတွက် Responsive ဖြစ်အောင် တည်ဆောက်ထားသော Full-Stack Web Application ဖြစ်ပါသည်။

## Termux မှ GitHub & Render သို့ Update တင်နည်း (၁ မိနစ်အတွင်း Live ပြောင်းမည်)
```bash
unzip -o ~/storage/downloads/tcg-game-shop-v2.zip -d ~
cp -r ~/tcg-game-shop-v2/* ~/tcg-game-shop/
cd ~/tcg-game-shop
git add .
git commit -m "Upgrade to TCG Game Shop v2 Enterprise UI"
git push origin main
```
Render က `main` branch ကို Auto-Deploy လုပ်ပြီး ၁ မိနစ်အတွင်း Website အသစ် Live ပြောင်းသွားပါမည်။

## သီးသန့် Routes
- **User Top-Up Store:** `/` (Admin ခလုတ် လုံးဝမပါပါ)
- **User Live Arena:** `/live.html`
- **User Highlights & News:** `/highlights.html`
- **User Member Profile:** `/profile.html`
- **Private Admin Control Center:** `/admin.html` (Default PIN: `25092026`)
