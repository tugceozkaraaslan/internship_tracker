# Başlangıç denetimi

İncelenen sürüm `d47b96f`, 22 Kasım 2026. Yerel Git geçmişinde bir commit var. Başlangıçta `main` temiz ve yerel `origin/main` referansıyla aynıydı. Çalışma dalı `production-readiness`. Önceki geliştiricinin RLS notları geçmiş gözlemlerdir. Gerçek Supabase projesinin bugünkü durumu bu incelemede ölçülmedi.

## Çalışan sistem

- `src/main.jsx → AuthGate → App → useApplications` akışı var. React 19.3.1, Vite 6.4.6, Tailwind 4.3.5, Lucide ve Supabase JS 2.119.2 kullanılıyor. JavaScript ve JSX kullanıldığı için TypeScript type-check yok. URL router yok. Panel, liste ve mülakat görünümü bileşen durumuyla seçiliyor.
- Varsayılan yerel modda tarayıcı deposu, isteğe bağlı örnekler ve bozuk depoyu koruma mevcut. API modunda kayıt, e-posta onayını bekleme, giriş, oturum yenileme ve çıkış bulunuyor. Hesap değişimi paneli yeniden oluşturuyor. Şirket, başvurunun bir alanı. Ayrı şirket rehberi bulunmuyor.
- Form ve API katmanları şirket, pozisyon, ülke, durum, tarih, ilan adresi ve notu doğruluyor. Ekleme, listeleme, düzenleme, durum değiştirme ve onaylı silme mevcut. Arama şirket ve ülke alanlarını tarıyor. Özet ve durum filtresi istemci tarafında. Mobil menü, küçük ekran kuralları, form etiketleri, yerleşik dialog, hata, boş liste ve yükleme durumları var.
- `backend/main.py` ince HTTP katmanı. `models.py` istek ve çıktı sözleşmeleri, `auth.py` oturum bağımlılığı, `config.py` ayarlar, `store.py` bellek, `postgres_store.py` veri erişimi. SQLAlchemy Core ve psycopg asenkron motoru var. Her işlem transaction kullanıyor. Havuz iki bağlantı, taşma sıfır. Şu ölçekte ek servis veya repository arayüzü gerekmiyor.
- FastAPI `GET /health` ile bağımlılığı kontrol ediyor. `/applications` GET/POST, `/applications/{id}` GET/PATCH/DELETE. Başarı kodları 200/201/204. Girişsiz istek 401, bulunamayan veya erişilemeyen kayıt 404, geçersiz girdi 422, bağımlılık hatası 503. OpenAPI ve Swagger mevcut.
- `db_schema.py` UUID PK, sıralama için unique identity, tipli tarih, durum CHECK içeriyor. Migration 001, `auth.users` FK, yeni satırlarda sahip zorunluluğu ve `(user_id, created_order)` indeksini ekliyor. Eskiden sahipsiz kalmış satırları koruyor. Aynı şirkete farklı başvurular geçerli.
- Auth servisinin proje bazlı `/auth/v1/user` yanıtı imzanın doğrulanması için güven sınırıdır. Ardından issuer, audience, rol, süre, subject, session UUID ve dönen kullanıcı karşılaştırılıyor. İstemciden sahip kabul edilmiyor. Parametreli SQL, React metin kaçışları, HTTP(S) ilan adresleri ve tam origin CORS mevcut. API kimliği Authorization başlığında taşınıyor. Cookie tabanlı oturum gerektiren bir yazma endpoint'i bulunmadı. İnceleme yaklaşımı için [OWASP REST rehberi](https://cheatsheetseries.owasp.org/cheatsheets/REST_Security_Cheat_Sheet.html).

## Ölçülen başlangıç

Mevcut lock ile temiz npm kurulumu başarılı. Python 3.12.9 ortamında yedi doğrudan gereksinim karşılandı. Node 26.2 ile 15/15 test geçti. Python unittest 21 test buldu, 19 geçti, canlı DB ve iki hesap gerektiren 2 test atlandı. Sentetik API ayarlarıyla Vite build başarılı, en büyük JS 502,89 kB ve boyut uyarısı var. Vite ve Uvicorn ayrı loopback portlarında başladı. Bu aşamada bellek ve taklit Auth ile doğrulama yapıldı.

Çalışma dizininde ignore edilen yerel ayarlar ve yedek dizini var. Değerler rapora alınmadı. Tüm erişilebilir Git referanslarındaki dosya adları ve özel anahtar, parolalı PostgreSQL URI, yaygın token ve JWT kalıpları tarandı, eşleşme bulunmadı. Bu sonuç harici klonları, GitHub ayarlarını veya her olası sır biçimini kapsamaz. npm audit başlangıç kilidinde bilinen açık bildirmedi.

## Bulgular ve çalışma planı

| Öncelik | Dosya | Neden ve etki | Planlanan işlem |
|---|---|---|---|
| P0 | backend/postgres_store.py, migrations/001*, docs/rls-rollout | Başlangıç yalnızca RLS bayrağına ve iki kısıt adına bakıyor. Önceki notlar ayrıcalıklı bağlantı kullanıldığını belirtiyor. Bir sahiplik filtresi hatasında DB bağımsız koruma sağlamayabilir. Mevcut API'de doğrulanmış veri sızıntısı gözlenmedi. | Sınırlı yürütme rolü, transaction kapsamlı kimlik, rol/politika kontrolü ve iki kullanıcılı bağımsız DB testi. |
| P0 | backend/config.py, src/hooks/useApplications.js, vite.config.js | Eksik dağıtım ayarı RAM veya yerel tarayıcı moduna düşebilir. Yeniden başlatmada başvuru kaybı veya yanlış yerde saklama riski var. | Açık production profili, zorunlu kalıcı depo, TLS ve frontend build doğrulaması. Yerel demo modu korunacak. |
| P0 | backend/backup_applications.py | Kısıtlı role geçildiğinde yedek komutu yalnızca görünür satırları sayıp aynı kapsamdan dışa aktarıyor. Boş yedeği doğrulanmış sayabilir. | Salt okunur snapshot'ta RLS satır eleyecekse komutu durdur. Yedek için ayrı yönetim bağlantısı kullan. |
| P1 | backend/config.py, backend/main.py | Sunucu yalnızca loopback kabul ediyor. Platform portu ve production ayarları tanımlı değil. | Render başlangıcı, açık CORS origin, health check, redakte edilmiş hata ve erişim logları. |
| P1 | backend/README.md, docs/rls-rollout | Kontrollü rol geçişi taslakta, gerçek kod ve CI dışında. Yanlış kullanıcıyla migration veya geri dönüş riski var. | Sıralı migration, yedek, ayrı ortamda geri yükleme doğrulaması, veri koruyan geri dönüş talimatları. |
| P1 | .github/workflows (başlangıçta yok), backend/requirements.txt | CI yok. Python sürüm aralıkları aynı commit'in farklı paketlerle kurulmasına izin veriyor. | Test edilen bağımlılıkları sabitle, test, build ve güvenlik taraması ekle. |
| P2 | src/services/applicationApi.js | Auth servisi geçici 503 verdiğinde geçerli token da reddedilmiş sayılıyor. | 401 ve geçici servis arızasını ayır, yeniden deneme ve test. |
| P2 | src/components/AuthGate.jsx, src/hooks/useApplications.js | Panel giriş ekranına statik bağlı, veri modu kararı tekrarlanıyor. | Paneli ihtiyaçta yükle, modu ortak kaynaktan al. |
| P2 | frontend dağıtımı, backend/main.py | Tarayıcı güvenlik başlıkları tanımlı değil. | Statik uygulama için CSP ve çerçeve koruması, özel API cevapları için no-store. |
| P2 | README.md, src/lib/applications.js, src/components/ApplicationForm.jsx | README kimliği gelecekteki özellik sayıyor. Kilitli SDK en az Node 22 istiyor. JS yıl sıfırı kabul ederken Python reddediyor. Not hata metninin erişilebilir alan bağı eksik. | Kurulumu ve işlevleri güncelle, tarih kuralını ve hata açıklamasını hizala. |
| P3 | src/App.jsx, backend/postgres_store.py | Liste hesap başına bütünüyle çekiliyor. Tarih sıralama ve filtre her render'da çalışıyor. | Kişisel kullanım için davranışı koru. Kayıt sayısı ve ölçülen gecikme büyürse sayfalama ekle. |

Uygulama sırası: önce P0 rol ve yapılandırma değişiklikleri, sonra geçici hata akışı ve deployment, ardından izole PostgreSQL, API ve tarayıcı doğrulaması. Son aşamada resmî fiyatlarla platform seçimi, kurulum rehberi ve kabul matrisi hazırlanacak. Gerçek veri üzerinde migration, ücretli servis ve yayın ayrı onaya bağlı.
