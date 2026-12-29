# Test sonuçları (29 Aralık 2026)

`npm run dev` + `node test/mock-gumroad.mjs`, sonra `npm test`: 12/12 geçti.

| Konu | Sonuç |
|---|---|
| Gece yarısı İstanbul 21:00, Kahire 22:00, New York 05:00 UTC | 4 sn önce kapalı, hemen sonra açık |
| Mühürlüyken sayfa kodu, API, önizleme etiketleri | Mesaj, gönderen, fotoğraf adresi yok |
| Tarayıcıda mühürlüyken giden istekler | Yalnız sayfa, css, js, yazı tipi |
| Telefon saati 15 ay ileri | Sayfa açılmadı |
| Yanlış, iadeli, itirazlı anahtar; Gumroad kapalı | Ayrı ayrı anlaşılır hata |
| Aynı anahtar, küçük harfle, tiresiz, aynı anda iki istek | Tek sayfa |
| 12 MP, GPS bilgili 5 fotoğraf | Küçültülüp gönderildi, sunucu EXIF siliyor |
| Düzenleme linki | Açılışa kadar çalışıyor, sonra kapanıyor |
| 30 gün sonra silme, sayfa kapatma, bildirim | Çalışıyor |
| Sevgililer Günü'ne yönetimden geçiş | Kod değişmeden çalıştı |
| Tanıtım, gizlilik, şartlar, iade sayfaları; satın alma linki ayardan geliyor | Çalışıyor |
| Canlı test adresinde uçtan uca (gerçek D1 ve KV) | Çalıştı |

## Denenmedi
- Gerçek Gumroad ürünü ve gerçek anahtar (ürün bekleniyor; sahte sunucu kullanıldı).
- Gerçek iPhone, Safari, gerçek Android. Telefon ölçüleri Chromium'da taklit edildi.
- Gerçek HEIC çözme (yalnız uyarı denendi), müziğin kulakla dinlenmesi.
