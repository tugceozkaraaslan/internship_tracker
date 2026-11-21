# Internship Tracker

Staj ve iş başvurularını takip etmek için tamamen Türkçe, responsive React uygulaması. Varsayılan yerel mod tarayıcıda çalışır. İsteğe bağlı API modu, FastAPI üzerinden RAM veya PostgreSQL deposunu kullanır.

## Çalıştırma

Node.js 20.19+ veya 22.12+ kullanın.

```sh
npm install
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
2. Proje kökündeki `.env.example` dosyasını `.env.local` olarak kopyala. `VITE_DATA_MODE=api`, `VITE_API_URL=http://127.0.0.1:8000`, `VITE_SUPABASE_URL` ve `VITE_SUPABASE_PUBLISHABLE_KEY` değerlerini ayarla. PostgreSQL kullanıyorsan [sahiplik migration'ını](backend/README.md#auth-ve-migration-onayı) önce incele.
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

## Sonraki aşama

PostgreSQL modu yerel geliştirme içindir. Kullanıcı kimliği, kullanıcı bazlı erişim ve veri taşıma sonraki aşamalara bırakılmıştır.
