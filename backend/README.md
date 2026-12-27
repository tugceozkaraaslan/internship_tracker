# Internship Tracker API

FastAPI varsayılan `memory` modunda başvuruları RAM'de saklar. Bu kayıtlar sunucu yeniden başlatıldığında kaybolur. `postgres` modunda kayıtlar PostgreSQL'de kalır. React'in yerel modu tarayıcıdaki kayıtları ayrı tutar.

## Yerel çalıştırma

Python 3.12 veya üzeriyle proje kökünden çalıştır. Mevcut bir `.venv` varsa ilk satır atlanabilir.

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend/requirements.lock
.\.venv\Scripts\python.exe -m backend.main
```

Swagger UI: [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs)

## API

| Yöntem | Yol | Başarı kodu |
|---|---|---|
| GET | `/health` | 200 |
| GET | `/applications` | 200 |
| GET | `/applications/{id}` | 200 |
| POST | `/applications` | 201 |
| PATCH | `/applications/{id}` | 200 |
| DELETE | `/applications/{id}` | 204, gövdesiz |

POST için zorunlu alanlar `company`, `position`, `country`, `date` (YYYY-MM-DD) ve `status`. Durumlar: Başvurulacak, Başvuruldu, Mülakat, Teklif, Ret. `url` ve `notes` gönderilmezse boş metin, `isDemo` gönderilmezse `false` döner. Yeni `id`, React'in ürettiği kimliklerle aynı biçimde bir UUID v4 metnidir. Kimliği sunucu oluşturur. Yol parametresi, React deposunun metin kimlikleriyle uyumlu olarak UUID biçimini zorunlu tutmaz. Boş olmayan ama depoda bulunmayan kimlikler 404 döner.

PATCH yalnızca gönderilen alanları değiştirir. İlan bağlantısı veya notu temizlemek için boş metin gönder. `id` değiştirilemez. Geçersiz istekler 422 döner.

## Ayarlar

Varsayılan değerler kodda tanımlıdır. Değiştirmek için `backend/.env.example` dosyasını `backend/.env` olarak kopyala veya sistem ortam değişkenlerini ayarla. Sistem değişkenleri dosyadaki değerlerden önceliklidir.

| Değişken | İşlev |
|---|---|
| `TRACKER_ENV` | Yerelde `development`, Render üzerinde `production`. |
| `TRACKER_HOST` | Yerelde `127.0.0.1`, production profilinde varsayılan `0.0.0.0`. Render `PORT` değerini sağlar. |
| `TRACKER_PORT` | Dinleme portu. Varsayılan `8000`. |
| `TRACKER_CORS_ORIGINS` | Tarayıcı isteklerine izin verilen, virgülle ayrılmış tam origin adresleri. Varsayılan Vite adresi `http://127.0.0.1:5173`. |
| `DATA_STORE` | `memory` (varsayılan) veya `postgres`. |
| `DATABASE_URL` | Yalnızca PostgreSQL modunda kullanılan bağlantı URI’si. |
| `SUPABASE_URL` | Auth için Supabase proje adresi. |
| `SUPABASE_PUBLISHABLE_KEY` | Aynı projenin publishable anahtarı. |

Vite farklı bir portta başlarsa tarayıcıdaki tam adresi CORS listesine ekle. CORS bir kimlik doğrulama mekanizması değildir. Production profili açık HTTPS origin ve kalıcı PostgreSQL bağlantısı gerektirir.

## Supabase PostgreSQL kurulumu

1. Supabase projesinde **Connect → Session pooler** bölümündeki bağlantı URI’sini kullan. URI’yi ve veritabanı parolanı yalnızca yerel `backend/.env` dosyasında veya backend süreç ortamında tut. Parolada URI için özel karakterler varsa bunları yüzde kodlamasıyla yaz.
2. `backend/.env.example` dosyasını `backend/.env` olarak kopyala. `DATA_STORE=postgres` seç ve `DATABASE_URL` için kendi Session pooler URI’ni kullan. Varsayılan TLS modu `require`. Sunucu sertifikası ve ana makine doğrulaması için Supabase CA dosyasıyla `sslmode=verify-full` ve `sslrootcert` kullanılabilir.
3. İlk kurulumda `backend.init_db` komutuyla temel şemayı hazırla. Mevcut tablosu olan projede bu adımı atla. PostgreSQL modunu başlatmadan önce Auth sahipliği migration'ını inceleyip onayla.

```powershell
.\.venv\Scripts\python.exe -m backend.init_db
```

`init_db` yalnızca eksik `internship_tracker` şemasını ve `applications` tablosunu oluşturur. Var olan tabloyu silmez, dönüştürmez veya veri taşımaz. Şema kurulum rolünün şema ve tablo oluşturma yetkisi olmalıdır. Tablo tanımı `db_schema.py` içindedir ve ileride bir migration aracının metadata kaynağı olabilir. Backend başlangıçta beklenen tablo ve sütunları sorgular. Bağlantı veya şema hatasında başlangıç başarısız olur. Çalışma sırasında veritabanı işlemi hata verirse transaction geri alınır ve API `503` döndürür.

Tablo UUID birincil anahtarı ve PostgreSQL `DATE` alanı kullanır. API bunları mevcut metin biçiminde döndürür. `is_demo` sütunu API’de `isDemo` olarak kalır. Dahili `created_order`, listeleme sırasını korur. Pydantic API doğrulaması devam eder. Tabloyu Supabase Data API’nin açık şemalarına ekleme.

## Auth ve migration onayı

1. Mevcut verinin bir yedeğini al ve [sahiplik migration'ını](migrations/001_application_ownership.sql) incele. Bu dosya otomatik çalıştırılmaz. Onaydan sonra Supabase SQL Editor ile bir kez uygula ve backend’i `.\.venv\Scripts\python.exe -m backend.main` komutuyla başlat. Bu başlatma adımından önce 002 migration ve sınırlı rol ayarlarını da tamamla. Sıra ve rol kurulumu [dağıtım rehberinde](../docs/DEPLOYMENT.md).
2. Backend ve frontend ortam dosyalarına aynı projenin adresini ve **publishable** anahtarını yaz. Veritabanı URI’si sadece backend’de kalır. Supabase Auth e-posta sağlayıcısını ve yerel frontend’inin tam adresini Site URL / Redirect URLs ayarlarında yapılandır. Varsayılan Vite adresi `http://127.0.0.1:5173`.
3. Migration mevcut satır değerlerine dokunmaz. Sahipsiz satırlar `user_id IS NULL` olarak kalır ve hiçbir kullanıcıya görünmez. Sonradan aktarım gerekiyorsa yedek üzerinden kayıt ID’si ile doğrulanmış hesap UUID’sini tek tek eşleştir. Ayrı bir onayla sadece onaylı ID ve halen NULL olan satırlara sahiplik yaz. Belirsiz eşleşmeleri sahipsiz bırak. Tamamı doğrulanmadan genel `NOT NULL` geçişi yapma.

Migration, yeni satırlar için sahiplik zorunluluğu ve `auth.users` dış anahtarı ekler. Hesap silme işlemi, hesapla ilişkili kayıtlar varken PostgreSQL tarafından engellenir. Mevcut uygulamada hesap ve veri silme yaşam döngüsü yoktur.

### Migration öncesi Windows yedeği

Proje kökünden `.\.venv\Scripts\python.exe -m backend.backup_applications` çalıştır. Komut, `applications` tablosunun CSV verisini ve sütun, kısıt, indeks, izin ve RLS tanımlarını aynı salt okunur PostgreSQL anlık görüntüsünden alır. Yedek `.db-backups/` altında Windows DPAPI ile mevcut Windows hesabına bağlı şifreli bir dosyadır. Çıktıda yalnızca kontroller, dosya yolu ve şifreli dosyanın özeti bulunur.

Bağımsız doğrulama için aynı Windows hesabında `.\.venv\Scripts\python.exe -m backend.backup_applications --verify <dosya-yolu>` kullan. Bu yedek bir `pg_restore` arşivi değildir. Kurtarma gerekirse aynı hesapta şifreyi açıp CSV ve katalog tanımlarını önce ayrı bir kurtarma ortamında kullan. Komut veritabanına geri yükleme yapmaz.

Auth servisi imzayı projenin kendi `/auth/v1/user` uç noktasında doğrular. Backend başarılı yanıtın ardından issuer, audience, zaman, rol, oturum ve kullanıcı claim’lerini kontrol eder. Bu yaklaşım HS256 veya asimetrik anahtarlarla çalışır ve JWKS'ye ihtiyaç duymaz. Bir token için başarısız doğrulama başka bir kimlikle tekrar edilmez.

API her CRUD sorgusunu doğrulanmış kullanıcıya göre sınırlar. 002 migration dört sahiplik politikası ve ayrı bir çalışma rolü oluşturur. PostgreSQL deposu aynı transaction içinde kullanıcı UUID’sini iletir. Başlangıçta gerçek rol, RLS etkinliği, politika hedefleri ve koşulları denetlenir. Yönetim parolası yalnızca kurulum ve yedekleme oturumlarında kullanılır.

## Test

Var olan iki kullanıcı oturumuyla salt okunur izolasyon testi için, API modunda çalışan uygulamayı iki ayrı tarayıcı profilinde farklı hesaplarla aç. Her profilde [yerel test sayfasını](http://127.0.0.1:5173/tools/live-isolation.html) aç. En az bir mevcut başvurusu olan A profilinde test referansını üret. Yalnızca bu referansı B profiline aktar ve ikinci testi çalıştır. Araç mevcut oturumu okur; Supabase oturumunu yenilemez. HTTP istekleri yerel FastAPI’ye yönlendirmesiz GET olarak gider.

Terminal alternatifi `.\.venv\Scripts\python.exe -m backend.check_live_isolation`. Gizli alana access token, `Bearer` değeri veya tam `Authorization` başlığı girilebilir. Windows terminalinin yapıştırma davranışı gizli girişte farklılık gösterebilir; bu durumda tarayıcı aracını kullan.

```powershell
.\.venv\Scripts\python.exe -m unittest backend.test_api backend.test_postgres backend.test_auth backend.test_live_isolation -v
```

Canlı testler için onaylı migration ve Supabase ayarları gerekir. İki ayrı kurgusal hesaba ait kısa ömürlü access token’ları güvenli bir yerel yöntemle `TRACKER_TEST_ACCESS_TOKEN_A` ve `TRACKER_TEST_ACCESS_TOKEN_B` ortam değişkenlerine tanımla. Bu değerleri komut geçmişine, ekrana veya dosyalara yazma. Test yeni bir backend örneğinde kalıcılığı ve ikinci kullanıcının erişim reddini kontrol eder. Yalnızca ilk hesabın kendi oluşturduğu test kaydını temizler.

```powershell
$env:TRACKER_RUN_POSTGRES_TESTS = "1"
.\.venv\Scripts\python.exe -m unittest backend.test_postgres.LivePostgresTests -v
Remove-Item Env:TRACKER_RUN_POSTGRES_TESTS
```
