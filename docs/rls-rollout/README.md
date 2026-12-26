# RLS geçişi ve doğrulama

Uygulanan SQL dosyaları [001 sahiplik](../../backend/migrations/001_application_ownership.sql) ve [002 çalışma rolü](../../backend/migrations/002_runtime_rls.sql). Önceden inceleme amacıyla tutulan backend yaması artık doğrudan uygulama kodunda. Migration sırası, staging ve production ayarları [dağıtım rehberinde](../DEPLOYMENT.md).

[İzole koşucu](verify-isolated.py) yeni bir geçici PostgreSQL kümesi oluşturur, adresini ve veri dizinini doğrular ve eski biçimli bir tabloya her iki migration'ı uygular. Ayrı yönetim ve uygulama bağlantıları, login öncesi/sonrası izinler, iki kullanıcı, havuzun commit/rollback sonrası temizlenmesi, yanlış politika hedefi ve [002 geri dönüşü](rollback_002.sql) kontrol edilir. Sunucu kapanınca yalnızca o koşu için oluşturulan geçici dizin temizlenir. Auth yanıtları sentetiktir.

```sh
python docs/rls-rollout/verify-isolated.py "$(pg_config --bindir)" "$(command -v openssl)"
```

Windows'ta iki argüman olarak PostgreSQL bin dizini ve openssl.exe yolunu ver. Normal koşu sertifika ve sunucu adını doğrular. Salt yerel, TLS desteği olmayan bir test paketi için koşucunun ayrı fixture seçeneği vardır. Production bağlantı kuralı her zaman `verify-full` gerektirir.

Uygulama dışı SQL çalıştırma yetkisi veya çalışma rolü parolası olan kişi transaction kimliğini ayarlayabilir. Çalışma parolasını yalnızca API sürecine ver. Gerçek Supabase projesindeki etkin rol ve A/B sonuçları ancak o ortamda ölçülebilir.
