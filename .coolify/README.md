# Dizin dağıtımı

Coolify'da Git kaynağı olarak `barisariburnu/dizin`, dal olarak yalnızca `main` kullanılır. Kök dizindeki `Dockerfile` uygulamayı derler. Konteyner 3000 numaralı portta dinler.

- `/app/db` için yalnızca Dizin'e ait kalıcı bir Docker volume bağlayın. Varsayılan veritabanı `file:/app/db/dizin.db` dosyasıdır.
- `ADMIN_PASSWORD` değerini Coolify'da yalnızca çalışma zamanında kullanılacak gizli bir değişken olarak tanımlayın. Varsayılan kullanıcı `admin` olur.
- GitHub push olaylarını Coolify'ın GitHub webhook adresine JSON olarak gönderin. İki tarafta aynı imza anahtarını kullanın ve otomatik dağıtımı etkinleştirin. Önizleme dağıtımlarını kapalı tutun.
- İlk kurulum tabloları oluşturur. Örnek kayıt eklemez. Sonraki dağıtımlar aynı volume üzerinden devam eder.
- Yeni sürümleri dağıtmadan önce kalıcı verileri yedekleyin. Ayrı bir Compose kurulumu için alternatif tanım `.coolify/compose.yaml` dosyasındadır.

İsteğe bağlı [hata izleme](MONITORING.md) için `SOURCE_COMMIT` derleme argümanı ve çalışma zamanı DSN değeri gerekir.

## Boş kurulum kontrolü

Yeni bir imajın ağ erişimi olmadan başlayabildiğini ve katalogda kayıt bulunmadığını doğrulamak için proje kökünde çalıştırın. Test yalnızca geçici konteynerin kendi dosya sistemine yazar.

```sh
docker build -t dizin-check .
docker run --rm --network none -i dizin-check node --input-type=module < tests/docker-smoke.mjs
```
