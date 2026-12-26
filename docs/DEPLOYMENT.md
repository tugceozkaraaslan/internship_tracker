# Internship Tracker’ı yayına alma

Hedef, Cloudflare Pages üzerinde React arayüzü, Render üzerinde tek FastAPI süreci ve Supabase üzerinde PostgreSQL ile Auth. Tarayıcı oturumunu Supabase'den alır. Başvuru işlemleri HTTPS üzerinden FastAPI'ye gider. Veritabanı parolası yalnızca backend'dedir. Gerçek verileri taşımadan önce aşağıdaki adımları ayrı bir test projesinde tamamla. Bu rehberdeki platform işlemleri ve migration'lar manuel yapılır.

## Maliyet ve platform seçimi

26 Aralık 2026 UTC tarihinde kontrol edilen koşullara göre sağlayıcı alt alan adları, kişisel trafik ve mevcut ücretsiz kotalarla tahmini aylık altyapı **0 USD**. Alan adı, özel e-posta sağlayıcısı, kota aşımı ve ücretli yükseltmeler bu tahmine dahil değildir. GitHub özel depo Actions dakikalarını kendi hesap kotandan izle.

| Katman ve seçenek | İşletim ve sınırlar | Bu proje için sonuç |
|---|---|---|
| Cloudflare Pages Free | Statik Vite çıktısı, yönetilen HTTPS, GitHub build, build logları ve ortam değişkenleri. Ayda 500 build, aynı anda 1 build. Statik dosyalar uyumaz. | Seçildi. Küçük panel için fonksiyon veya DB sürücüsü gerektirmez. [Limitler](https://developers.cloudflare.com/pages/platform/limits/) · [Git bağlantısı](https://developers.cloudflare.com/pages/configuration/git-integration/) |
| Vercel Hobby | Kişisel ve ticari olmayan projeler için ücretsiz. Git önizlemeleri, HTTPS, build ayarları/logları. İlk 100 GB hızlı veri aktarımı dahil. Statik frontend'de işlem soğuk başlangıcı yok. | Uygun alternatif. Bu projede Vercel Functions gerekmiyor. [Hobby koşulları](https://vercel.com/docs/plans/hobby) |
| Netlify Free | Yeni kredi bazlı plan ayda 300 kredi sunuyor. Bir production deploy 15 kredi kullanıyor. Trafik de bütçeyi tüketebilir. Statik Vite, Git deploy, HTTPS, build logları ve ortam ayarları destekleniyor. | Az sayıda sürüm için uygun. Sürüm sıklığı maliyet takibini etkiliyor. [Kredi tablosu](https://docs.netlify.com/manage/billing/billing-for-credit-based-plans/credit-based-pricing-plans/) |
| Render Free Web Service | Python, GitHub, HTTPS, gizli ayarlar, build/runtime logları, health check. 15 dakika boşta kalınca uyur. Sonraki istek servisi uyandırır. Aylık 750 saat çalışma alanında paylaşılır. Disk geçicidir. | Seçildi. Tek süreç, küçük bağlantı havuzu ve harici kalıcı PostgreSQL mevcut mimariye uyuyor. [Free koşulları](https://render.com/docs/free) · [Python API](https://render.com/docs/deploy-fastapi) |
| Railway Free / Hobby | Free plan uyuyan servisler için her ay 5 USD kullanım kredisi sağlar. Hobby 5 USD/ay taban ücretlidir ve dahil kullanımı aşmak faturayı artırır. Python, GitHub, ortam ayarları, HTTPS ve loglar mevcut. Supabase'e TLS ile bağlanabilir. | Kullanım bazlı alternatif. Aralık değişikliği eski 1 USD bilgisinin yerini aldı. [Fiyatlar](https://docs.railway.com/pricing) · [4 Aralık duyurusu](https://railway.com/changelog/2026-12-04-free-plan-5-dollars) |
| Supabase Free | 2 aktif proje, proje başına 500 MB DB, 50.000 aylık aktif kullanıcı ve 5 GB egress. Bir hafta hareketsizlikten sonra duraklatma uygulanır. Free planına otomatik yedek dahil değildir. | Auth ve ilişkisel veriler aynı projede. İkinci ücretsiz proje uygunluğu hesap kotasına bağlı. [Fiyat ve yedek koşulları](https://supabase.com/pricing) |

Bu ücretsiz mimaride ilk API isteği gecikebilir. Supabase duraklatıldıysa önce Dashboard üzerinden projeyi sürdür. Sürekli erişim gerektiğinde ücretli seçenek için güncel tutarı ve bütçeyi ayrıca onayla. [Render ücretsiz servis davranışı](https://render.com/docs/free)

## 1. Sürümü ve test ortamını hazırla

1. GitHub'a göndereceğin commit'i seç. GitHub Actions **Tracker CI** kontrollerinin geçtiğini doğrula. Bu workflow yayın yapmaz. Production için yalnızca onaylanan commit'lerin girdiği ayrı bir yayın dalı kullanabilirsin.
2. Supabase'de test projesinin adını ve proje referansını kaydet. Staging ve production için ayrı DB, Auth hesapları, Render hizmetleri ve Pages ayarları kullan. Testte yalnızca kurgusal başvuru oluştur. Free hesapta iki Render servisinin saatleri aynı kotayı paylaşır.
3. Supabase **Connect** bölümünden proje URL'sini, **Settings → API Keys** bölümünden `sb_publishable_` ile başlayan public anahtarı al. Frontend'e giden her `VITE_*` değeri build dosyalarından okunabilir.
4. Frontend için bir Pages proje adı seç. Örneğin frontend adresi `https://staj-panelim.pages.dev` olabilir. Render veya Pages farklı bir adres verirse aşağıdaki ayarları gerçek adresle güncelle. Gerçek veriyi etkileyen SQL, production deploy, ücret veya DNS işlemi öncesinde proje sahibinin onayını al.

## 2. Veritabanını yedekle ve migration durumunu belirle

Yönetim bağlantısını operatörün bilgisayarında kullan. Çalışan API'ye yalnızca sınırlı rol bağlantısı verilecek. Supabase SQL Editor'da önce şu salt okunur sorguları çalıştır.

```sql
SELECT to_regclass('internship_tracker.applications') AS applications;
SELECT rolname, rolcanlogin, rolbypassrls
FROM pg_roles WHERE rolname = 'internship_tracker_backend';
SELECT conname, convalidated, pg_get_constraintdef(oid)
FROM pg_constraint WHERE conrelid = to_regclass('internship_tracker.applications');
SELECT policyname, roles, cmd, qual, with_check FROM pg_policies
WHERE schemaname = 'internship_tracker' AND tablename = 'applications';
```

- **Tablo varsa** öncelikle şifreli yedek al. Windows'ta yönetim oturumunda `DATA_STORE=postgres` ve yönetim URI'sini ortam üzerinden ayarlayıp `python -m backend.backup_applications` çalıştır. Ardından `python -m backend.backup_applications --verify <yedek-dosyası>` ile içeriği doğrula. DPAPI yedeğini aynı Windows hesabı açabilir. Komut RLS'nin filtrelediği bir bağlantıyla eksik snapshot üretirse işlemi durdurur.
- **Kurtarma için** ayrıca güvenli depoda taşınabilir bir PostgreSQL yedeği tut. Supabase'in CLI yedek rehberini izleyerek roller, şema ve veri çıktılarının kapsamını kontrol et. Uygulama tablosu yedeği Auth kullanıcılarını kapsamaz. Ayrı kurtarma veritabanında gerekli Auth kimliklerini, sahip eşleşmelerini, kayıt sayısını ve örnek okuma işlemini doğrula. Yedek çıktılarını Git dışında ve şifreli tut. Kişisel kullanımda haftalık ve her migration öncesi yedek al. [Supabase yedekleri](https://supabase.com/docs/guides/platform/backups)
- **Tablo yoksa** ayrı yönetim terminalinde backend paketlerini kur. `TRACKER_ENV=development`, `DATA_STORE=postgres` ve hedef projenin yönetim `DATABASE_URL` ayarıyla proje kökünden `python -m backend.init_db` çalıştır. Şema kaynağı `backend/db_schema.py`. `internship_tracker` şemasını Supabase Data API exposed schemas listesine ekleme.
- **Migration 001** için FK, sahiplik CHECK ve `applications_user_order_idx` indeksini denetle. Tablo varsa indeksi `SELECT to_regclass('internship_tracker.applications_user_order_idx');` ile görebilirsin. Temel şema hazır ve 001 uygulanmamışsa SQL Editor'da dosyanın tamamını tek çalıştırmada uygula. Tümü zaten doğruysa 001'i atla. Kısmi veya farklı şemada ilerlemeden önce farkı incele. Eski sahipsiz kayıtlar korunur ve panelde görünmez. Genel bir kullanıcıya otomatik atama yapılmaz. [001 migration](../backend/migrations/001_application_ownership.sql)
- **Migration 002** için hedefte RLS açık, başlangıçta politika ve aynı adlı rol yoksa dosyanın tamamını tek çalıştırmada uygula. Migration'lar bağlantı açılışında veya CI'dan production'a uygulanmaz. 002, dört politika ve en az yetkili `NOLOGIN` rolünü oluşturur. Rol veya politika zaten varsa sonucu katalogdan karşılaştır. Onaylı geçişte eski ayrıcalıklı servisi durdurup oturumlarını boşalt. [002 migration](../backend/migrations/002_runtime_rls.sql)

## 3. Çalışma rolünü ve TLS bağlantısını hazırla

1. Yönetim rolü ile **psql** oturumunda `\password internship_tracker_backend` çalıştır ve parola yöneticisinin ürettiği yeni parolayı gizli isteme gir. Ardından `ALTER ROLE internship_tracker_backend LOGIN;` çalıştır. Supabase yönetim parolasını bu role kopyalama.
2. Supabase **Connect → Session pooler** adresini al. Kullanıcı adı alanında yönetim kullanıcısını `internship_tracker_backend.PROJE_REFERANSI` ile değiştir. Port ve hostname için paneldeki değerleri kullan. Paroladaki URI özel karakterlerini yüzde kodla. Session pooler, IPv4 kullanan uzun ömürlü API için uygundur. [Supabase bağlantı seçenekleri](https://supabase.com/docs/guides/database/connecting-to-postgres)
3. Hedefin TLS sertifikasını doğrulayacak güvenilir CA'yı temin et. Supabase Dashboard'daki veritabanı SSL ayarlarını ve kullandığın **pooler hostname** için geçerli sertifika zincirini kontrol et. Render'da **Environment → Secret Files** ile CA PEM dosyasını `db-ca.pem` adıyla yükle. URI'nin sonuna `?sslmode=verify-full&sslrootcert=/etc/secrets/db-ca.pem` ekle. Mevcut sorgu parametreleri varsa `&` ile birleştir. Sertifika doğrulama hatasında CA ve host eşleşmesini düzelt. [Supabase SSL](https://supabase.com/docs/guides/platform/ssl-enforcement) · [Render secret files](https://render.com/docs/configure-environment-variables)
4. Sınırlı rol ile ayrı bir psql bağlantısı aç. Aşağıdaki sorguda her iki rol adı da `internship_tracker_backend`, sonuç `true` olmalıdır. Aynı bağlantıda transaction bağlamı verilmeden yapılan `SELECT count(*) FROM internship_tracker.applications` sıfır dönmelidir. Gerçek proje için bu ölçümleri kaydet.

```sql
SELECT current_user, session_user,
       row_security_active('internship_tracker.applications'::regclass) AS rls_active;
```

## 4. Render üzerinde API'yi hazırla

1. **New → Blueprint** ile GitHub deposunu ve onaylanan dalı seç. İlk uygulama deploy başlatır. Production onayı öncesinde yalnızca ayrı staging projesinde ilerle. Önizlemede tek **Free Web Service** olmalı. `render.yaml` build, başlangıç, plan ve health yolunu içerir. [Blueprint ayarları](https://render.com/docs/blueprint-spec)
2. **Environment** altında aşağıdaki değerleri gir. Program production profilinde eksik veya güvensiz ayarda başlatmayı reddeder. İlk deploy CA dosyası eklenmeden başlamışsa dosyayı ekleyip aynı commit'i yeniden deploy et.

| Render ayarı | Kaynak ve değer |
|---|---|
| `TRACKER_ENV`, `DATA_STORE` | Blueprint sırasıyla `production` ve `postgres` verir. |
| `DATABASE_URL` | Adım 3'te hazırlanan sınırlı rolün gizli session pooler URI'si. |
| `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` | Hedef Supabase projesinin HTTPS URL'si ve publishable anahtarı. |
| `TRACKER_CORS_ORIGINS` | Tam Pages origin'i, örneğin `https://staj-panelim.pages.dev`. Sonunda slash veya path kullanma. |
| `PORT` | Render sağlar. Production varsayılan host `0.0.0.0`, bir worker ve iki DB bağlantısı kullanılır. |

3. Build komutu `pip install -r backend/requirements.lock && pip check`, başlangıç komutu `python -m backend.main`. Python 3.12 ailesi `.python-version` dosyasında seçilmiştir. Render adresini kopyala. Tarayıcıda bu adresin sonuna `/health` eklediğinde 200 ve `{"status":"ok"}` beklenir. Oturumsuz `/applications` isteği 401 dönmelidir. `/health` DB erişimini kontrol eder. Auth ve A/B testleri ayrıca yapılır. [Render health checks](https://render.com/docs/health-checks)
4. **Logs** içinde startup ve kontrollü DB hata olaylarını incele. Production erişim logu uygulama düzeyinde kapalıdır. Token, URI ve kişisel başvuru içeriğini hata raporuna ekleme. Otomatik production deploy Blueprint'te kapalı. Onay sonrası **Manual Deploy** ile CI'dan geçen commit'i seç.

## 5. Cloudflare Pages ve Supabase Auth

1. **Workers & Pages → Create → Pages → Connect to Git** ile depoyu seç. Kök dizini depo kökü, build komutu `npm run build:hosted`, çıktı dizini `dist`. Build ortamında `NODE_VERSION=24` kullan. **Production** ve **Preview** ayarlarını ayrı gir. Preview için yalnızca staging projesinin adreslerini kullan veya preview build'lerini kapat. [Build ayarları](https://developers.cloudflare.com/pages/configuration/build-configuration/)
2. **Settings → Environment variables** alanında `VITE_DATA_MODE=api`, `VITE_API_URL` için Render'ın tam HTTPS origin'i, `VITE_SUPABASE_URL` ve `VITE_SUPABASE_PUBLISHABLE_KEY` için aynı Supabase projesinden aldığın değerleri gir. Değişiklikten sonra yeni build gerekir. Üretilen `dist/_headers` yalnızca ayarlanan bağlantı hedeflerini açar. Pages'in yerleşik SPA davranışı derin yolları ana HTML'e taşır. Panel sekmeleri mevcut uygulamada URL'ye yazılmaz. [Pages sunumu](https://developers.cloudflare.com/pages/configuration/serving-pages/) · [Başlıklar](https://developers.cloudflare.com/pages/configuration/headers/)
3. Production dalı olarak yalnızca onaylı sürümlerin taşındığı dalı seç. İlk **Save and Deploy** işlemi yayın yapar. Sonraki yayınlar için production branch build kontrolünü kapatabilir veya korumalı yayın dalına sadece onaydan sonra merge yapabilirsin. Sağlayıcı alt alanlarında HTTPS hazırdır. [Dal ayarları](https://developers.cloudflare.com/pages/configuration/branch-build-controls/)
4. Supabase **Authentication → URL Configuration** içinde **Site URL** ve izin verilen redirect adresini frontend'in kesin HTTPS adresi yap. Staging projesine kendi frontend adresini, yerel geliştirme projesine `http://127.0.0.1:5173` ekle. **Sign In / Providers** bölümünde e-posta ve onay ayarlarını kontrol et. Varsayılan SMTP yalnızca proje ekibi adreslerine ve düşük gönderim limitleriyle hizmet verir. Ekip dışı hesapların kayıt onayı için doğrulanmış bir SMTP sağlayıcısı gerekir. Ücretli hizmeti bütçe onayından sonra seç. [Redirect ayarları](https://supabase.com/docs/guides/auth/redirect-urls) · [SMTP koşulları](https://supabase.com/docs/guides/auth/auth-smtp)

## 6. Yayın kararı ve geri dönüş

- Staging'de iki ayrı tarayıcı profili ve iki test hesabı kullan. Kayıt, onay e-postası, giriş, sayfa yenileme, ekleme, düzenleme, arama, durum ve silmeyi dene. A ve B'nin kendi listelerini karşılaştır. A'nın kurgusal kaydında B'nin GET/PATCH/DELETE isteklerinin 404 döndüğünü, A içeriğinin korunduğunu ve oturumsuz isteğin 401 olduğunu doğrula. Onaylı staging üzerinde otomatik test komutu ve token değişkenleri [backend test bölümünde](../backend/README.md#test).
- Render yeniden başlatıldıktan sonra A'nın kaydı hâlâ görünmeli. Çıkıştan sonra korumalı panel kapanmalı. Yanlış origin'den yapılan CORS ön isteği reddedilmeli. Testler geçince sürüm commit'ini, yedek zamanını, sayımları ve kullanılan rolleri kaydet. Production geçişi için ayrıca onay al.
- Frontend sorunu için önceki başarılı Pages deployment'ını seç. API sorunu için yeni trafik ve yazmaları durdur. Render **Events → Rollback** ile yalnızca mevcut şema ve sınırlı rolle uyumlu bir sürüme dön. Uyumlu sürüm yoksa API kapalı kalır. [Render rollback](https://render.com/docs/rollbacks)
- 002 geri alınacaksa yeni rolün tüm API ve pooler oturumlarını boşalt. Yönetim bağlantısından `NOLOGIN` ver ve etkin bağlantı kalmadığını doğrula. Onayla geri dönüş SQL'ini uygula. Dört politika ve ilgili hibeler kaldırılır. RLS ve 001 sahipliği korunur. Rol `NOLOGIN` kalır. Tekrar geçişte aynı isimli rol nedeniyle 002 durur. Rolün bağımlılıkları ve hibeleri incelenmeden yeniden kullanma. [002 geri dönüş SQL'i](rls-rollout/rollback_002.sql)
- 001 için otomatik down migration yok. Doğrulanmış sahiplik verisi ve kullanıcı anahtarlarının kaldırılması kayıp yaratabilir. Eski sürüme dönüş gerektiğinde önce ayrı bir kurtarma ortamında yedeği açıp veri farkını ölç. Yazma penceresinde oluşan kayıtları uzlaştır. Production geri yüklemesi için ayrı onay al.
