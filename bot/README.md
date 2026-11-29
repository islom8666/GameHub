# TopGameHub Telegram boti

Bot topgamehub.uz katalogini Telegram ichida ko'rsatadi: toifalar, sahifalash, o'yin kartasi (rasm, izoh, «O'ynash» tugmasi), qidirish (nom yozish kifoya), UZ/RU/EN tillari va saytni Telegram ichida ochish tugmasi.

## Qanday ishlaydi (avtomatlashtirish)

1. Siz `index.html` ga o'yin qo'shib, `sync.ps1` ni ishga tushirasiz.
2. GitHub Actions (`deploy-bot.yml`) `index.html` dan katalogni o'zi o'qiydi, testlarni yurgizadi va botni Cloudflare'ga joylaydi.
3. Bot yangi o'yinni o'zi ko'rsatadi. Botga qo'lda hech narsa qilish shart emas.

Bot Cloudflare Workers'da ishlaydi (bepul tarif yetadi, server kerak emas).

## Bir martalik sozlash

### 1. Botni yaratish
Telegram'da **@BotFather** → `/newbot` → nom va `...bot` bilan tugaydigan manzil bering. U sizga **token** beradi.
Bot rasmi va tavsifi uchun shu yerda `/setuserpic`, `/setdescription`, `/setabouttext` ni ishlating.

### 2. Cloudflare
1. https://dash.cloudflare.com da bepul akkaunt oching.
2. **Account ID** ni o'ng tomondagi panelda ko'rasiz (Workers & Pages sahifasi).
3. **My Profile → API Tokens → Create Token** → shablon **Edit Cloudflare Workers** → yarating va tokenni nusxalang.

### 3. GitHub Secrets
Repo → **Settings → Secrets and variables → Actions → New repository secret**. To'rtta qiymat qo'shing:

| Nomi | Qiymat |
|---|---|
| `BOT_TOKEN` | BotFather bergan token |
| `WEBHOOK_SECRET` | o'zingiz o'ylab topgan uzun tasodifiy qator (harf va raqam, 30+ belgi) |
| `CLOUDFLARE_API_TOKEN` | 2-qadamdagi token |
| `CLOUDFLARE_ACCOUNT_ID` | 2-qadamdagi Account ID |

Tokenlarni hech qachon kodga yoki chatga yozmang. Faqat GitHub Secrets'da turadi.

### 4. Ishga tushirish
Repo → **Actions → Deploy Telegram bot → Run workflow**. Yashil bo'lsa, botga `/start` yozing.

## Mahalliy tekshirish
```
node tools/export-games.js   # bot/games.json yasaydi
node bot/test.mjs            # botni Telegram'siz sinaydi
```

## Eslatma
Havolasi yo'q o'yinlar (masalan, hozircha Mortal Kombat) botda ko'rsatilmaydi.
