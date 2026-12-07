# MK-Held — İELEV B1 Sprach-Trainer (GitHub Pages / statik sürüm)

Orijinal "MK-Held" ön yüzü (değiştirilmeden), **gerçek Google Sign-In** ile
**@ielev.k12.tr** hesaplarına kısıtlı, **kayıt yok**. Statik barındırma için her
şey tarayıcıda çalışır; yapay zeka doğrudan Gemini'ye gider.

Yayın adresi: **https://kemalgumussoy.github.io/mk-held/**

## Nasıl çalışır
- `index.html` bir Google ile Giriş düğmesi gösterir. Google kimlik jetonu (ID token)
  tarayıcıda doğrulanır (aud, süre, `email_verified`) ve e-posta alanının
  `@ielev.k12.tr` olup olmadığı kontrol edilir. Doğruysa uygulama açılır.
- Uygulamanın `/api/gemini/*` çağrıları tarayıcıda yakalanır ve doğrudan Gemini'ye
  (`config.js` içindeki anahtarla) gönderilir.

## Kurulum (hepsi tarayıcıdan)

### 1) Gemini API anahtarı
- https://aistudio.google.com/apikey → **Create API key**.
- Google Cloud Console → **APIs & Services → Credentials** → o anahtarı aç →
  **Application restrictions → Websites (HTTP referrers)** → şunu ekle:
  `https://kemalgumussoy.github.io/*`
- (Önerilir) anahtar için bir **kota/limit** belirle.

### 2) config.js
- Depodaki `config.js` dosyasını düzenle, anahtarı yapıştır:
  `window.GEMINI_API_KEY = "...";`

### 3) Google OAuth
- **Credentials →** OAuth istemcin → **Authorized JavaScript origins** →
  `https://kemalgumussoy.github.io` ekle.
- **OAuth consent screen / Audience → User type = Internal**
  (sadece @ielev.k12.tr hesapları girsin).

### 4) GitHub Pages
- Repo **Settings → Pages → Source: Deploy from a branch → `main` / `(root)`**.
- Birkaç dakika sonra site `https://kemalgumussoy.github.io/mk-held/` adresinde yayında.

## Güvenlik notu
Statik barındırmada Gemini anahtarı sayfada görünür; bu yüzden **HTTP referrer
kısıtı + kota** şarttır. `@ielev.k12.tr` kapısı tarayıcıda uygulanır (teknik biri
atlatabilir). Daha sıkı güvenlik için sunuculu (Vercel) sürüme geçilebilir.
