# Dizin dağıtımı

Coolify'da Git kaynağı olarak `barisariburnu/dizin`, dal olarak yalnızca `main` kullanılır. Kök dizindeki `Dockerfile` uygulamayı derler. Konteyner 3000 numaralı portta dinler.

- `/app/db` için yalnızca Dizin'e ait kalıcı bir Docker volume bağlayın. Varsayılan veritabanı `file:/app/db/dizin.db` dosyasıdır.
- `ADMIN_PASSWORD` değerini Coolify'da yalnızca çalışma zamanında kullanılacak gizli bir değişken olarak tanımlayın. Varsayılan kullanıcı `admin` olur.
- GitHub push olaylarını Coolify'ın GitHub webhook adresine JSON olarak gönderin. İki tarafta aynı imza anahtarını kullanın ve otomatik dağıtımı etkinleştirin. Önizleme dağıtımlarını kapalı tutun.
- İlk kurulum tabloları oluşturur. Örnek kayıt eklemez. Sonraki dağıtımlar aynı volume üzerinden devam eder.
- Yeni sürümleri dağıtmadan önce kalıcı verileri yedekleyin. Ayrı bir Compose kurulumu için alternatif tanım `.coolify/compose.yaml` dosyasındadır.

İsteğe bağlı [hata izleme](MONITORING.md) için `SOURCE_COMMIT` derleme argümanı ve çalışma zamanı DSN değeri gerekir.

## Sağlık kontrolü

Coolify'da **Healthcheck → Container command** seçin ve `node /app/scripts/healthcheck.mjs` komutunu etkinleştirin. Aralık 30 saniye, zaman aşımı 5 saniye, başlangıç süresi 40 saniye ve deneme sayısı 3'tür. Dockerfile aynı kontrolü tanımlar. Compose kurulumları bu ayarları imajdan alır.

Komut konteyner içinde `127.0.0.1` üzerinden `GET /api/health` çağrısı yapar. Uygulama katalog tablosunu okuyabiliyorsa boş katalogda da HTTP 200 döner. Veritabanı hatasında HTTP 503 döner. Komut bağlantı, yanıt veya zaman aşımı hatasında 1 koduyla çıkar.

## Boş kurulum kontrolü

Yeni bir imajın ağ erişimi olmadan başlayabildiğini ve katalogda kayıt bulunmadığını doğrulamak için proje kökünde çalıştırın. Test yalnızca geçici konteynerin kendi dosya sistemine yazar.

```sh
docker build -t dizin-check .
docker run --rm --network none -i dizin-check node --input-type=module < tests/docker-smoke.mjs
```
