# Başvuru tablosu RLS geçiş taslağı

Bu dizindeki dosyalar inceleme içindir. Canlı migration klasöründe yer almazlar ve çalışan uygulamaya yüklenmezler.

## Kapsam ve önkoşullar

- Yeni DPAPI yedeği başvuru tablosunun verilerini ve katalog şemasını kapsıyor. İki kayıt var ve ikisinin de sahibi var. Önceki sahipsiz test kaydı kullanıcı tarafından silindi ve geri yüklenmeyecek.
- Mevcut tabloda RLS açık, politika yok. Yetkili bağlantı rolü RLS’yi atlayabiliyor. Yeni rol tablo sahibi veya sahip rolün üyesi olmayacak. `PUBLIC`, `anon` ve `authenticated` için mevcut erişim sınırları korunacak.
- Canlıya uygulamadan hemen önce hedefi, şema önkoşullarını ve yedeğin güncelliğini yeniden kontrol et. Canlı ortama bağlantı ve DDL için açık onay gerekir. Kurgusal test kaydı yazımı ve temizliği ayrıca onaylanır.

## Onay sonrası sıra

1. Önce ayrı bir PostgreSQL ortamında [rol ve politika taslağını](role-and-policies.draft.sql) uygula. Taslak tek transaction kullanır. Yeni rol `NOLOGIN` olarak kalır. Tablo sahipliği ve mevcut kısıtlar değişmez.
2. Yönetim oturumunda yeni role güvenli bir şifre ata, ardından `LOGIN` ver. Şifreyi SQL dosyasına, komut geçmişine veya çalışma çıktısına yazma. Yeni role eski rolün üyeliğini verme. Supabase Session pooler ve doğrulanmış TLS ile ayrı bir yerel backend örneği başlat. Bağlantı bilgisi yalnızca o örneğin gizli yapılandırmasında bulunmalı.
3. [Backend yamasını](backend.draft.patch) dağıtım için ayrı çalışma kopyasına uygula. Kimliği yalnızca FastAPI’nin doğruladığı JWT’den al. Bağlı UUID parametresiyle `set_config(..., true)` çağrısını ve CRUD sorgusunu aynı transaction içinde çalıştır. Mevcut sahiplik filtreleri korunur. `/health` kullanıcı bağlamı gerektirmez. Başlangıç kontrolü beklenen bağlantı rolünü, RLS’nin bu rol için etkin olduğunu ve dört politikayı arar.
4. Aşağıdaki testler geçmeden çalışan backend’in bağlantısını değiştirme. Yeni rolün ayrı bağlantıda etkin yetkilerini incele. Doğrudan ve dolaylı rol üyelikleri, `PUBLIC` hibeleri ve beklenmeyen `SECURITY DEFINER` erişimleri özellikle kontrol edilmeli. `created_order` kimlik sütunu için başlangıçta ayrı sequence izni yok. Kurgusal POST testi gerek gösterirse yalnızca o sequence için gereken izin değerlendirilir.
5. Onaylı canlı geçişte SQL’i ve yeni rolün kimlik bilgisini kontrollü sırayla hazırla. Yama ve yeni bağlantı ayarı birlikte devreye alınmalı. Eski örneğin bağlantılarını boşaltmadan geçişi bitmiş sayma. Yeni ayar başarısızsa trafik eski ayrıcalıklı role otomatik yönlendirilmez.

## Test planı

[Windows yalıtılmış test koşucusu](verify-isolated.py), geçici bir PostgreSQL kümesi ve backend kopyası oluşturur. PostgreSQL araçlarının `bin` dizinini ve OpenSSL çalıştırılabilir dosyasını argüman olarak alır. TLS desteği bulunmayan yerel PostgreSQL paketleri için `--local-plaintext-fixture` seçeneği yalnızca doğrulanmış loopback kümesine özgüdür; canlı bağlantının TLS kuralına dokunmaz. Koşucu Supabase yerine sentetik imzaları kontrol eden bir HTTP taklidi kullanır.

| Ortam | Test | Beklenti |
|---|---|---|
| Ayrı PostgreSQL | Yeni rol ve şema başlangıç kontrolü | Bağlanan ve etkin rol aynı; tablo sahibi değil; RLS etkin; sadece dört beklenen politika mevcut |
| Ayrı PostgreSQL | Uygulama filtresi olmadan doğrudan SQL | A bağlamı A satırını görür; B bağlamı A satırını okuyamaz, değiştiremez veya silemez; bağlamsız sorgu ve varsa sahipsiz kurgusal satır görünmez |
| Ayrı PostgreSQL | Yanlış sahip ile INSERT ve sahiplik değiştirme | Sahiplik politikası veya sütun izni reddeder; A kendi satırını oluşturabilir ve değiştirilebilir alanı güncelleyebilir |
| Ayrı PostgreSQL | Havuz boyutu 1 ile A → B → bağlamsız; commit, hata/rollback ve iptal | Aynı fiziksel bağlantı yeniden kullanılsa da önceki UUID etkili değil; paralel A/B isteklerinde kayıtlar karışmıyor |
| Canlı, salt okunur | Ayrı A/B oturumlarıyla mevcut liste ve tekil GET | A kendi kaydında 200; B kendi listesinde 200; A kaydı B listesinde yok ve B tekil GET isteğinde 404; token yoksa 401 |
| Canlı, yazma için ayrı onay | A’nın bu test için oluşturduğu silinebilir kurgusal kayıtla B’nin PATCH/DELETE denemesi | Her ikisi de 404; A her denemeden sonra kaydı 200 ile aynı içerikte okur; onaylı temizliği yalnızca A test kaydının kimliğiyle yapar |

Sahiplik testi için gerçek başvurulara yazma isteği gönderilmez. Geçici test transaction’ı kapsamında doğrudan SQL sınanabilir. Uygulama üzerinden yapılan ayrı HTTP isteklerinin tek bir dış rollback kapsamına girdiği varsayılmaz. Beklenmeyen 2xx, yanlış kullanıcının satırını görme, rol/izin hatası veya kayıt farkında test durdurulur.

## Geri dönüş

Önce yeni backend örneğini durdur ve uygulama havuzu ile yeni role ait pooler oturumlarının boşaldığını doğrula. Gerekirse yönetim oturumundan yeni role ayrı bir işlemde `NOLOGIN` ver; bu komut mevcut bağlantıları tek başına kapatmaz. Ardından [geri dönüş taslağı](rollback.draft.sql) yalnızca eklenen dört politikayı ve yeni role verilen izinleri geri alır. Tablo, mevcut sahiplik kısıtları, kullanıcılar ve kayıtlar kalır. Rol de `NOLOGIN` olarak bırakılır.

Uygulamanın ayrıcalıklı eski bağlantıya otomatik dönüşü yoktur. Yeni bağlantı kullanılamıyorsa etkilenen API’yi durdur ve olayı değerlendir. Yedekten geri yükleme gerekirse önce ayrı kurtarma ortamında doğrula. Canlı veri geri yüklemesi veya eski ayrıcalıklı rolün yeniden kullanımı için ayrı onay gerekir.

Transaction parametresi PostgreSQL tarafında JWT doğrulamaz. Yalnızca FastAPI’nin doğrulanmış kimliği aktardığına güvenilir. Çalışma rolü parolası veya bu rolle keyfî SQL çalıştırma yetkisi ele geçirilirse bu kimlik taklit edilebilir.
