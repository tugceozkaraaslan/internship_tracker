<div align="center">

# 🎯 Internship Tracker

**Staj ve iş başvurularını tek bir kişisel çalışma alanında takip et.**

Türkçe arayüz · Responsive tasarım · Hesaba bağlı kalıcı veriler

[![Canlı Demo](https://img.shields.io/badge/Canlı_Demo-Vercel-16a34a?style=for-the-badge&logo=vercel)](https://internship-tracker-alpha-seven.vercel.app/)
[![Tracker CI](https://github.com/tugceozkaraaslan/internship_tracker/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/tugceozkaraaslan/internship_tracker/actions/workflows/ci.yml)

[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-6-646CFF?logo=vite&logoColor=white)](https://vite.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![FastAPI](https://img.shields.io/badge/FastAPI-009688?logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![Python](https://img.shields.io/badge/Python-3.12-3776AB?logo=python&logoColor=white)](https://www.python.org/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Supabase](https://img.shields.io/badge/Supabase-3ECF8E?logo=supabase&logoColor=black)](https://supabase.com/)
[![Render](https://img.shields.io/badge/Render-000000?logo=render&logoColor=white)](https://render.com/)

</div>

---

## 🔗 Canlı uygulama

**[Internship Tracker'ı aç](https://internship-tracker-alpha-seven.vercel.app/)**

Staj arama sürecinde farklı şirketlerdeki başvuruları, tarihleri, mülakatları ve sonuçları tek bir panelden yönetmek için geliştirdiğim full-stack web uygulaması. İlk sürüm tarayıcıda yerel kayıt tutarken, güncel canlı sürüm Supabase Auth ile oturum açmayı ve PostgreSQL üzerinde kullanıcıya özel kalıcı kayıtları destekler.

Canlı sürümde oturum açmak gerekir. Ücretsiz hosting nedeniyle uzun süre kullanılmadığında ilk API isteği gecikebilir.

## 📸 Uygulama ekranları

Aşağıdaki görüntüler 27 Aralık 2026'da canlı Vercel sürümünden alındı. Kişisel kayıt ayrıntıları ekranda gösterilmedi; görüntü almak için hiçbir başvuru oluşturulmadı veya değiştirilmedi.

### Genel bakış

<img width="1902" height="986" alt="image" src="https://github.com/user-attachments/assets/bbf65334-3bb9-46d7-9d4a-fedba5162434" />


*Tıklanabilir istatistik kartları, durum dağılımı ve başvuru araması.*

<table>
  <tr>
    <td width="50%" valign="top">
      <strong>🔐 Hesaba giriş</strong><br />
      <img src="docs/screenshots/login.jpg" alt="Supabase Auth giriş ekranı" width="100%" />
      <br /><sub>E-posta ve parola ile oturum açma.</sub>
    </td>
    <td width="50%" valign="top">
      <strong>➕ Yeni başvuru</strong><br />
      <img src="docs/screenshots/new-application.jpg" alt="Yeni başvuru formu" width="100%" />
      <br /><sub>Şirket, pozisyon, ülke, durum, tarih ve isteğe bağlı notlar.</sub>
    </td>
  </tr>
  <tr>
    <td colspan="2" valign="top">
      <strong>💬 Mülakatlar</strong><br />
      <img src="docs/screenshots/interviews.jpg" alt="Mülakat görünümü ve filtreler" width="100%" />
      <br /><sub>Mülakat aşamasındaki başvuruları ayrı bir görünümde takip etme.</sub>
    </td>
  </tr>
</table>

## ✨ Özellikler

- **Başvuru yönetimi:** Kayıt ekleme, görüntüleme, düzenleme ve silme (CRUD).
- **Takip süreci:** Başvurulacak, Başvuruldu, Mülakat, Teklif ve Ret durumları.
- **Dashboard:** Dinamik toplamlar, tıklanabilir durum kartları ve başvuru dağılımı.
- **Arama ve filtreleme:** Şirket veya ülke araması, durum filtresi ve tarihe göre sıralama.
- **Başvuru detayları:** Pozisyon, tarih, ilan bağlantısı ve kişisel notlar.
- **Hesap yönetimi:** Supabase Auth ile e-posta/parola tabanlı giriş, kayıt ve çıkış.
- **Veri izolasyonu:** Kullanıcı başına kayıt sahipliği, API kontrolleri ve PostgreSQL Row-Level Security (RLS).
- **Responsive arayüz:** Masaüstü ve mobil tarayıcılar için Türkçe arayüz; erişilebilir form, modal ve hata bildirimleri.
- **Yerel geliştirme modu:** Backend olmadan tarayıcı deposu ve isteğe bağlı kurgusal örneklerle uygulamayı keşfetme.

## 🧰 Teknoloji yığını ve canlı altyapı

| Katman | Teknoloji | Yayın ortamı |
| --- | --- | --- |
| Frontend | React 19, Vite 6, Tailwind CSS 4, Lucide | **Vercel** (statik çıktı) |
| API | Python 3.12, FastAPI, Uvicorn, Pydantic | **Render** (Web Service) |
| Veritabanı | PostgreSQL, SQLAlchemy Core, psycopg | **Supabase** |
| Authentication | Supabase Auth, Bearer access token | **Supabase** |
| Test ve CI | Node test runner, unittest, Playwright, PostgreSQL, GitHub Actions | GitHub |

```mermaid
flowchart LR
    U["Kullanıcı / Tarayıcı"] --> F["React + Vite<br/>Vercel"]
    F -->|"Oturum açma"| A["Supabase Auth"]
    F -->|"HTTPS + Bearer token"| B["FastAPI<br/>Render"]
    B -->|"Oturum doğrulama"| A
    B -->|"TLS + sınırlı DB rolü"| D[("Supabase PostgreSQL<br/>RLS")]
```

| Servis | Adres / dosya |
| --- | --- |
| Canlı frontend | [internship-tracker-alpha-seven.vercel.app](https://internship-tracker-alpha-seven.vercel.app/) |
| Backend health check | [API /health](https://internship-tracker-api-oqc1.onrender.com/health) |
| API dokümantasyonu | [Swagger UI](https://internship-tracker-api-oqc1.onrender.com/docs) |
| Render dağıtım yapılandırması | [render.yaml](render.yaml) |

Cloudflare Pages ilk frontend yayınında kullanıldı; erişim sorunları nedeniyle güncel demo adresi Vercel'e taşındı. Render backend ve mevcut Supabase veritabanı korunuyor.

## 🛡️ Güvenlik ve veri yönetimi

- API, kullanıcı access token'ını Supabase Auth üzerinden doğrular; başvuru işlemlerini doğrulanmış kullanıcı kimliği ile sınırlar.
- PostgreSQL şemasında başvuru sahipliği ve SELECT / INSERT / UPDATE / DELETE için ayrı RLS politikaları bulunur. Runtime rolü tablo sahibi değildir ve RLS'yi atlayamaz.
- Production profili PostgreSQL, geçerli Auth ayarları, HTTPS CORS origin'leri ve `sslmode=verify-full` gerektirir; sessizce RAM veya yerel tarayıcı deposuna geçmez.
- `DATABASE_URL` ve yönetim parolaları backend'de gizli tutulur. `VITE_*` değişkenleri tarayıcıya açıktır; bu alanlara secret/service-role anahtarı veya veritabanı parolası koyulmaz.
- Şema sahipliği ve RLS migration'ları manuel incelenip uygulanır; CI tarafından production veritabanına otomatik uygulanmaz. Şifreli uygulama yedeği ve geri dönüş prosedürü bulunur.

## 🚀 Yerelde çalıştırma

### Gereksinimler

- Git, Node.js 24 ve npm
- API modu için Python 3.12
- API modu için Supabase Auth projesi; kalıcı PostgreSQL modu için veri şeması ve runtime rolü

### 1. Frontend — bağımsız yerel mod

```bash
git clone https://github.com/tugceozkaraaslan/internship_tracker.git
cd internship_tracker
npm ci
npm run dev
```

Tarayıcıda [http://127.0.0.1:5173](http://127.0.0.1:5173) adresini aç. Varsayılan mod `local`; mevcut bir ortam dosyan varsa `VITE_DATA_MODE=local` olduğundan emin ol.

Yerel mod kayıtları tarayıcıdaki localStorage'da tutar; cihazlar arasında eşitlemez. “Kurgusal örneklerle dene” seçeneği yalnızca yerel modda kullanılabilir. Tarayıcı verilerinin temizlenmesi yerel kayıtları siler.

### 2. FastAPI ve Supabase — API modu

Windows PowerShell'de proje kökünden:

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend/requirements.lock
Copy-Item backend/.env.example backend/.env
Copy-Item .env.example .env.local
```

> Mevcut `.env` veya `.env.local` dosyalarınız varsa kopyalama adımlarını atlayın. Gerçek değerleri Git'e dahil etmeyin.

Frontend için `.env.local`:

```dotenv
VITE_DATA_MODE=api
VITE_API_URL=http://127.0.0.1:8000
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

Backend için `backend/.env`:

```dotenv
TRACKER_ENV=development
DATA_STORE=memory
TRACKER_CORS_ORIGINS=http://127.0.0.1:5173
SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

Her iki ortamda aynı Supabase projesi kullanılmalı. `memory` yalnızca geliştirme içindir; servis yeniden başlatılınca kayıtlar kaybolur. Kalıcı veri için `DATA_STORE=postgres`, sınırlı çalışma rolüne ait `DATABASE_URL` ve [backend veritabanı kurulumunu](backend/README.md#supabase-postgresql-kurulumu) tamamla. Mevcut veritabanında yedek almadan migration çalıştırma.

İki ayrı terminalde:

```powershell
# Terminal 1 — API
.\.venv\Scripts\python.exe -m backend.main
```

```bash
# Terminal 2 — Frontend
npm run dev
```

Linux/macOS için Python yolu `.venv/bin/python` olur. Supabase Auth redirect listesinde yerel frontend adresi bulunmalı. API modu yerel kayıtları otomatik taşımaz.

- Frontend: `http://127.0.0.1:5173`
- Swagger: `http://127.0.0.1:8000/docs`

## 🌐 Canlı dağıtım

Güncel kurulum **Vercel Hobby + Render Free + Supabase Free** üzerindedir.

**Vercel — yalnızca frontend:**

| Build ayarı | Değer |
| --- | --- |
| Production branch | `main` |
| Framework | Vite |
| Root directory | `./` |
| Install command | `npm ci` |
| Build command | `npm run build:hosted` |
| Output directory | `dist` |

Hosted build için dört değişken gerekir: `VITE_DATA_MODE=api`, Render HTTPS adresi için `VITE_API_URL`, `VITE_SUPABASE_URL` ve `VITE_SUPABASE_PUBLISHABLE_KEY`.

**Render — FastAPI:**

- Build: `pip install -r backend/requirements.lock && pip check`
- Start: `python -m backend.main`
- Health check: `/health`
- `TRACKER_ENV=production`, `DATA_STORE=postgres`, gizli `DATABASE_URL`, Supabase Auth ayarları ve `TRACKER_CORS_ORIGINS`. Üretimde CA sertifikası ile doğrulanmış TLS bağlantısı gerekir.
- `TRACKER_CORS_ORIGINS` değerine yalnızca izin verilen tam HTTPS frontend origin'lerini ekle, birden çok adresi virgülle ayır ve sona slash koyma.

**Supabase — Auth ve PostgreSQL:**

- Site URL / Redirect URLs ayarları gerçek frontend adresi ile eşleşmeli.
- Temel şema ve [001 sahiplik](backend/migrations/001_application_ownership.sql) ile [002 runtime RLS](backend/migrations/002_runtime_rls.sql) migration'ları doğru sırada hazırlanmalı.
- Ayrıntılı DB/TLS, yedek ve Render kurulum adımları: [dağıtım rehberi](docs/DEPLOYMENT.md). Bu rehberin frontend bölümü ilk Cloudflare Pages kurulumuna aittir; güncel Vercel ayarları yukarıdadır.

## 🔌 REST API

| Method | Endpoint | Açıklama | Başarılı yanıt |
| --- | --- | --- | --- |
| GET | `/health` | Servis ve veri deposu kontrolü | 200 |
| GET | `/applications` | Kullanıcının başvurularını listele | 200 |
| GET | `/applications/{id}` | Başvuru detayını getir | 200 |
| POST | `/applications` | Başvuru oluştur | 201 |
| PATCH | `/applications/{id}` | Başvuruyu kısmen güncelle | 200 |
| DELETE | `/applications/{id}` | Başvuruyu sil | 204 |

Başvuru uçları geçerli oturum token'ı gerektirir. Diğer kullanıcıya ait kayıtlar erişilebilir değildir (404); geçersiz veri 422, doğrulama eksikliği 401 ve veri deposu kesintisi 503 ile ele alınır. Ayrıntılar: [backend README](backend/README.md).

## 🧪 Test ve CI

```bash
npm test
npm run build
```

```powershell
.\.venv\Scripts\python.exe -m unittest discover -s backend -t . -v
$env:TRACKER_TEST_PYTHON = (Resolve-Path .venv/Scripts/python.exe).Path
npx playwright install chromium
npm run test:e2e
```

Tarayıcı testleri sentetik Auth ve geçici bellek deposuyla çalışır. Gerçek Supabase hesaplarına veya gizli anahtarlara ihtiyaç duymaz. CI; birim/API testlerini, hosted build'i, geçici PostgreSQL'de migration/RLS/rollback senaryolarını, Playwright akışlarını ve bağımlılık güvenlik kontrollerini çalıştırır. Gerçek Supabase entegrasyon testleri ayrıca yapılandırma gerektirir.

- [Tracker CI iş akışı](.github/workflows/ci.yml)
- [Geçmiş denetim ve test sonuçları](docs/FINAL_REPORT.md) — canlıya alma öncesi rapor.

## 📁 Repository yapısı

```text
internship_tracker/
├── src/
│   ├── components/          # Dashboard, başvuru formu, liste, AuthGate
│   ├── hooks/               # Başvuru işlemleri ve UI durumu
│   ├── services/            # API, localStorage ve Auth servisleri
│   └── lib/                 # Doğrulama ve birim testleri
├── backend/
│   ├── main.py              # FastAPI uçları
│   ├── auth.py              # Kullanıcı doğrulaması
│   ├── config.py            # Ortam ayarları
│   ├── postgres_store.py    # Kalıcı veri katmanı
│   ├── migrations/         # Sahiplik ve RLS
│   └── test_*.py            # Backend testleri
├── tests/browser/           # Playwright senaryoları
├── docs/
│   ├── screenshots/         # Canlı uygulama görüntüleri
│   ├── DEPLOYMENT.md
│   └── rls-rollout/
├── .github/workflows/ci.yml
├── render.yaml
└── vite.config.js
```

## ℹ️ Ücretsiz altyapı ve işletim notları

Ücretsiz kotalar içinde kişisel kullanım hedeflenmiştir; garantili kesintisiz çalışma sağlanmaz. Render boşta kaldığında uyuyabilir, Supabase Free hareketsizlikte duraklatılabilir. Yeni hesap onayı için Supabase'in varsayılan e-posta gönderim kısıtları geçerli olabilir. Düzenli yedek al ve kota durumunu takip et. Hosted build'in ürettiği `_headers` dosyası Cloudflare Pages biçimindedir; Vercel üzerinde eşdeğer güvenlik başlıklarının uygulanması ayrıca doğrulanmalıdır.

---

<div align="center">

**Geliştiren: [Tuğçe Özkaraaslan](https://github.com/tugceozkaraaslan)**

[🚀 Canlı uygulama](https://internship-tracker-alpha-seven.vercel.app/) · [📦 Kaynak kod](https://github.com/tugceozkaraaslan/internship_tracker)

</div>
