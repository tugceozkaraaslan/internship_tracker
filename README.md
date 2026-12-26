# Internship Tracker

Staj ve iş başvurularını takip etmek için tamamen Türkçe, responsive React uygulaması. Varsayılan yerel mod tarayıcıda çalışır. İsteğe bağlı API modu, FastAPI üzerinden RAM veya PostgreSQL deposunu kullanır.

## Çalıştırma

Node.js 24 ve npm kullanın. API için ayrıca Python 3.12 gerekir.

```sh
npm ci
npm run dev
```

Vite terminalde yerel adresi gösterir (varsayılan: http://127.0.0.1:5173).

```sh
npm test
npm run build
npm run preview
```

`build`, üretim dosyalarını `dist/` klasörüne yazar. `preview` bu çıktıyı yerelde sunar.

## FastAPI modunu açma

1. [Backend kurulumunu](backend/README.md) tamamla ve proje kökünden ayrı bir terminalde `.\.venv\Scripts\python.exe -m backend.main` komutunu çalıştır.
2. Proje kökündeki `.env.example` dosyasını yalnızca yerel ayar dosyası yoksa `.env.local` olarak kopyala. `VITE_DATA_MODE=api`, `VITE_API_URL=http://127.0.0.1:8000`, `VITE_SUPABASE_URL` ve `VITE_SUPABASE_PUBLISHABLE_KEY` değerlerini ayarla. PostgreSQL kullanıyorsan [sahiplik migration'ını](backend/README.md#auth-ve-migration-onayı) önce incele.
3. Vite’ı yeniden başlat ve `http://127.0.0.1:5173` adresini aç. FastAPI bu origin'e varsayılan olarak izin verir. Vite başka bir portta çalışıyorsa backend ayarına tam origin'i ekle.

Yerel moda dönmek için `VITE_DATA_MODE=local` ayarla ve Vite’ı yeniden başlat. Üretim çıktısı için mod ve adres build sırasında okunur. `VITE_*` değişkenleri tarayıcıya açıktır. Bu ayarlara gizli değer koyma.

FastAPI varsayılan olarak RAM kullanır ve yeniden başladığında RAM kayıtları kaybolur. Kalıcı depolama için [backend rehberindeki PostgreSQL modunu](backend/README.md#supabase-postgresql-kurulumu) ayarla. API bağlantısı hatasında yerel kayıtlara geçiş yapılmaz. API modu yerel kayıtları okumaz, değiştirmez veya taşımaz. Kurgusal örnekleri yükleme seçeneği yerel modda kullanılabilir.

## Dosya yapısı

- `src/App.jsx`: Sayfa durumu, arama, filtreleme ve bileşenlerin birleştirilmesi.
- `src/components/Sidebar.jsx`: Genel bakış, başvurular ve mülakat görünümleri arasında gezinme.
- `src/components/Dashboard.jsx`: Sayılar ve tıklanabilir durum dağılımı.
- `src/components/ApplicationList.jsx`: Arama, filtre, liste ve boş durum ekranları.
- `src/components/ApplicationForm.jsx`: Yeni kayıt ve düzenleme formu; alan doğrulama.
- `src/components/Modal.jsx`: Klavye odağı yönetilen, Escape ile kapanan erişilebilir iletişim kutusu.
- `src/components/Toast.jsx`: Başarı ve hata bildirimleri.
- `src/hooks/useApplications.js`: Kayıt işlemleri ve depolama hatalarının arayüz yönetimi.
- `src/services/applicationStorage.js`: Sürümlenmiş localStorage okuma/yazma ve veri bütünlüğü denetimi.
- `src/services/applicationApi.js`: Fetch üzerinden FastAPI listeleme, ekleme, güncelleme ve silme istekleri.
- `src/lib/applications.js`: Durumlar, doğrulama, yerel tarih ve isteğe bağlı kurgusal örnekler.
- `src/lib/*.test.js`: Doğrulama ve depolama hata senaryoları.
- `src/styles.css`: Tailwind CSS ve responsive uygulama stilleri.
- `vite.config.js`: React ve Tailwind Vite eklentileri.

## Kullanım ve veri saklama

İlk açılış boş başlar. “Kurgusal örneklerle dene” seçeneği kullanıcı onayından sonra beş örnek ekler. Bu kayıtlar gerçek şirket ilanı veya doğrulanmış başvuru değildir; listede “Örnek” etiketi taşır.

Şirket, pozisyon, ülke, tarih ve durum zorunludur. İlan bağlantısı isteğe bağlıdır; girilirse yalnızca HTTP/HTTPS kabul edilir. Başvurulacak kayıtlarının tarihi planlanan başvuru tarihidir. Notlar düzenleme penceresinde okunur ve değiştirilir. Silme öncesinde onay istenir.

Yerel modda kayıtlar bu tarayıcıda `internship-tracker.applications.v1` anahtarında saklanır. Tarayıcı verilerini temizlemek yerel kayıtları siler. Tarayıcı depolaması engelliyse veya doluysa kayıt hatası gösterilir. Bozuk veri okunursa yeniden deneme veya açık onayla sıfırlama sunulur. Yerel modda sekmeler ve cihazlar arasında eşitleme yoktur.

## API kurulumu, test ve dağıtım

Windows üzerinde proje kökünde aşağıdaki komutları çalıştır. Linux veya macOS'ta Python yolu `.venv/bin/python` olur. Mevcut bir sanal ortamı yeniden kullanabilirsin.

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend/requirements.lock
.\.venv\Scripts\python.exe -m unittest discover -s backend -t . -v
```

Yerel bir API denemesi için `backend/.env.example` içindeki örnekleri kendi geliştirme ortamına uyarlayıp `backend/.env` dosyasında tut. `DATA_STORE=memory` ile de API girişi Supabase Auth gerektirir. Sunucu, kullanıcı verisi okuyan her istekte Auth servisine danışır. Kalıcı depoda FastAPI → SQLAlchemy Core → psycopg → PostgreSQL zinciri kullanılır. Yeni veritabanında temel tablo ve sırasıyla 001 ile 002 migration gerekir. Mevcut veritabanı için önce şema ve yedek kontrol edilir. Ayrıntılar [backend rehberinde](backend/README.md) ve [dağıtım rehberinde](docs/DEPLOYMENT.md).

| Ayar | Yeri | İşlev |
|---|---|---|
| `VITE_DATA_MODE`, `VITE_API_URL` | Frontend | `local` veya `api` ve FastAPI origin adresi |
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` | Frontend | Tarayıcıya açık proje adresi ve publishable anahtar |
| `TRACKER_ENV`, `DATA_STORE` | Backend | `development` / `production` ve `memory` / `postgres` |
| `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` | Backend | Frontend ile aynı Auth projesi |
| `DATABASE_URL` | Backend gizli ayarı | Sınırlı DB rolüne ait bağlantı URI’si. Production için doğrulanmış TLS |
| `TRACKER_CORS_ORIGINS` | Backend | Virgülle ayrılmış tam frontend origin adresleri |
| `TRACKER_HOST`, `TRACKER_PORT`, `PORT` | Backend | Yerel adres ve port. Production profilinde platformun `PORT` değeri öncelikli |

Tarayıcı testi iki geçici loopback sunucusu açar. Sentetik Auth ve bellek deposuyla çalışır. Özel bir DB veya Supabase hesabı gerekmez.

```powershell
$env:TRACKER_TEST_PYTHON = (Resolve-Path .venv/Scripts/python.exe).Path
npx playwright install chromium
npm run test:e2e
```

Üretim frontend'i için dört `VITE_*` ayarını tanımlayıp `npm run build:hosted` çalıştır. Çıktı `dist/` dizinidir. Render `python -m backend.main` ile API’yi başlatır. Şema değişiklikleri manuel uygulanır. Platform ayarları, maliyetler, yedek ve geri dönüş adımları [dağıtım rehberinde](docs/DEPLOYMENT.md). Başlangıç bulguları [proje denetiminde](docs/PROJECT_AUDIT.md), test sonuçları ve kalan yayın koşulları [nihai raporda](docs/FINAL_REPORT.md).
