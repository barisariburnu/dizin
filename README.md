# Dizin

Dizin, kurumda geliştirilen ve kurulan açık kaynak uygulamalarını ortak bir katalogda toplar. Kataloğu ve kapakları sunucuya erişebilen herkes görebilir. Yazma işlemleri yalnızca yöneticiye açıktır. Kurum dışına kapalı kullanım için Dizin'i iç ağda veya kurumun erişim katmanının arkasında yayınlayın.

## Yerel kurulum

Node.js 22 veya üzeri ve Bun kullanılır. Mevcut kurulumda `.env` dosyasını ve SQLite yolunu koruyun. İlk kurulumda `.env.example` dosyasını `.env` olarak kopyalayın. `ADMIN_USERNAME` ve güçlü, benzersiz bir `ADMIN_PASSWORD` belirleyin. İkisinden biri boşsa giriş kapalıdır.

```sh
bun install --frozen-lockfile
node node_modules/playwright-core/cli.js install chromium
bun run db:push
bun run dev
```

Katalog boş başlar. Yönetici girişi yaptıktan sonra ilk uygulamayı ekleyin.

[Yerel kataloğu açın](http://localhost:3000). Windows'ta yeni bir SQLite dosyası için Prisma şema motoru boş hata verirse, varsayılan ayarda aşağıdaki komutla boş dosyayı oluşturup `bun run db:push` komutunu tekrarlayın.

```sh
node -e "const fs=require('node:fs');fs.mkdirSync('prisma/db',{recursive:true});fs.closeSync(fs.openSync('prisma/db/dizin.db','a'))"
```

## Kullanım

- Ctrl+K veya ⌘K aramaya gider. Ad, açıklama, etiket ve adreslerde Türkçe karakterlere duyarsız arama yapılır. Koleksiyon, etiket ve durum filtreleri birlikte kullanılabilir. Favoriler o tarayıcıda saklanır.
- **Yönetici girişi** ile oturum açın. **Uygulama ekle** ile bir kayıt oluşturun. Kartın üç nokta menüsünden düzenleme ve onaylı silme işlemlerine ulaşın. Yönetici oturumu 8 saatte sona erer. Çıkış sunucudaki oturumu iptal eder.
- Ad ve açıklama zorunludur. Yayın adresi, GitHub deposu ve kapak olmadan da kayıt oluşturulabilir. Karta tıklayarak açıklamanın tamamını, durumu ve adresleri görebilirsiniz.
- Eski kayıtlar kaynak türü belirtilmeden korunur. Düzenlerken **Kurum içi** veya **Açık kaynak** seçebilirsiniz.

## Kapaklar

Yayın adresi girilince sunucu Chromium ile sayfanın ilk 1440 × 900 piksellik görünümünü alır. Önizleme **Kaydet** ile SQLite'a yazılır. Adres değişirse otomatik kapak yenilenir. Elle yüklenen kapak korunur. **Ekran görüntüsü al** ile yeniden deneyebilir veya **Görsel yükle** ile en fazla 3 MB ve 25 megapiksel PNG, JPEG ya da WebP seçebilirsiniz. Görseller WebP olarak saklanır. Görsel yoksa bir simge gösterilir.

- Kurulu bir tarayıcıyı kullanmak için `CHROMIUM_PATH` değerine Chromium veya Chrome çalıştırılabilir dosyasının tam yolunu verin.
- Otomatik önizleme yalnızca yönetici formunda çalışır. Tarayıcı kullanıcı çerezlerini veya parolaları taşımaz. Sayfa giriş formuna yönlendiriyorsa oturum açmadan görünen giriş ekranı alınır. Yönetim panelinin içini göstermek için hassas bilgileri gizlediğiniz bir görsel yükleyin. Kaydetmeden önce kapağı kontrol edin.
- Varsayılan olarak yalnızca herkese açık HTTP ve HTTPS hedeflerine standart portlar üzerinden erişilir. Özel ağ adresleri ve özel portlar için sunucu ortamında örneğin `CAPTURE_ALLOWED_HOSTS=portal.kurum.local,rapor.kurum.local:8443` tanımlayıp yeniden başlatın. Yalnızca belirtilen ana bilgisayar ve port ile aynı kökendeki özel ağ isteklerine izin verilir. Yerel geri döngü ve bağlantı yerel adresleri her zaman engellenir.
- Önizleme, sunucunun DNS ve ağ erişimini kullanır. En fazla 18 saniye, 160 GET isteği ve 25 MB kaynak bütçesi vardır. WebSocket ve servis çalışanı kullanılmaz. Bazı dinamik sayfalar eksik görünebilir. Hata olursa elle yükleyebilir veya varsayılan simgeyle kaydedebilirsiniz.

## Üretim

Mevcut veritabanını önce yedekleyin. Aynı `DATABASE_URL` ile `bun run db:push` çalıştırın. Bu değişiklik kaynak türü alanını, kapak ve oturum tablolarını ekler. `db:reset` kullanmayın.

```sh
bun run build
bun start
```

Üretim sunucusu Node.js kullanır. HTTPS ve güvenilir ters vekil kullanın. Giriş hız sınırını kurumun erişim katmanında yapılandırın. Veritabanı ve kapaklar birlikte yedeklenir.

Docker Compose ile `MONITORING_SOURCE_REVISION` değerini `git rev-parse HEAD` çıktısına ayarlayın. Konteyner için `DATABASE_URL=file:/app/db/custom.db` gibi kalıcı bir yol kullanın. Yerel geliştirme için kullanılan göreli yolu Compose'a aktarmayın. `./db` dizininin UID 1001 tarafından yazılabildiğini doğrulayın. Ardından `docker compose up --build` çalıştırın. Varsayılan port 2328'dir.

Docker imajındaki Chromium başlatıcısı, tarayıcının kendi ad alanı koruması yerine Linux Landlock ile dosya erişimini ve seccomp ile ağ soketlerini kısıtlar. Sunucunun bu iki özelliği desteklemesi gerekir. Yalıtım kurulamazsa görüntü alma işlemi durur. Kapsayıcıya ek yetki vermeyin. Docker dışında Chromium'un kendi koruması kullanılır.

[Coolify kurulumu](.coolify/README.md) için Dockerfile ve Dizin'e özel kalıcı bir veri alanı kullanın.

## Doğrulama

```sh
bun run lint
bunx tsc --noEmit
node --test tests/*.test.mjs
```

Dağıtım testi POSIX kabuğu kullanır. Windows'ta Git'in `bin` klasörü PATH içinde olmalıdır.

## Kaynaklar

Arayüz, [Square UI Bookmarks'ın Radix sürümünden](https://github.com/zerostaticthemes/square-ui/tree/8985cb634cc10d57988a187441ae9c971ed890ed/templates/bookmarks) Dizin'e uyarlanmıştır. [ln-dev UI lisansı](https://github.com/zerostaticthemes/square-ui/blob/8985cb634cc10d57988a187441ae9c971ed890ed/LICENSE.md) geçerlidir. Uygulama logoları [SVG Logos](https://github.com/gilbarbara/logos) ve [Simple Icons](https://simpleicons.org/) kaynaklarından alınmıştır. Markalar sahiplerine aittir.
