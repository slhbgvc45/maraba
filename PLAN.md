# PROJE: Gece 00:00'da açılan kişiye özel yılbaşı sayfası

Oyundan (trapbox) tamamen ayrı. Ona dokunulmaz, kodu ve veritabanı kullanılmaz.
Konuşma dili Türkçe, sitedeki yazılar İngilizce.

## Adımlar

1. [~] `/demo` ve açılış anı → test adresinde link → **onay bekle** (29 Aralık 21:00 Kahire)
2. [ ] D1 + KV, saat dilimi, gizlilik kapısı, `/p/<kod>`
3. [ ] `/create`, düzenleme linki, Gumroad doğrulama, yönetim sayfası (30 Aralık 16:00)
4. [ ] `/`, gizlilik, şartlar, iade, Report, ölçüm
5. [ ] Testler ve sonuç raporu, gerçek telefonda deneme → **onay** → canlı (30 Aralık akşamı)

Süre yetmezse süslemeden kısılır. Gizlilik, doğru saat ve ödeme anahtarından kısılmaz.

## Teknik kararlar

- Kod `maraba` deposunda. Cloudflare'de ayrı Worker, ayrı D1, ayrı KV.
- R2 hesapta kapalı (29 Aralık'ta denetlendi, hata 10042). Fotoğraflar KV'de.
- Kütüphane yok, düz JS. Yazı tipleri siteden sunulur, üçüncü tarafa istek gitmez.
- Müzik kodla üretilir: "Auld Lang Syne" (geleneksel ezgi, kamu malı), düzenleme bu projeye ait, CC0.

---

## FİKİR
Alıcı 9,99 $'a satın alır, isim, mesaj ve fotoğraflarla sayfasını kendisi yapar,
linki sevdiğine yollar. Sayfada geri sayım vardır. Alan kişinin saatiyle 31 Aralık
gecesi 00:00'da açılır, fotoğraflar ve mesaj çıkar.

## SÜRE (Kahire saati)
- 29 Aralık 21:00: /demo yayında
- 30 Aralık 16:00: sayfa yapma ve ödeme anahtarı çalışıyor
- 30 Aralık akşamı: telefonda test, satış açılıyor

Süre yetmezse süslemeden kıs. Gizlilik, doğru saat ve ödeme anahtarından kısma.

## SAYFALAR
1. `/` Kısa tanıtım: ne olduğu, "See a demo", "Get yours, $9.99" (Gumroad linki,
   ayardan değişsin), 3 soruluk SSS, gizlilik, şartlar ve iade linkleri.
2. `/demo` Uydurma isimli örnek. "Sample" yazsın. "Skip to midnight" düğmesiyle açılış
   hemen izlensin. Gerçek kişi fotoğrafı kullanma, çizim kullan.
3. `/create` Lisans anahtarını girer, sonra formu doldurur:
   alanın adı, gönderenin adı, mesaj (en çok 1000 karakter), 1-5 fotoğraf,
   alanın şehri (saat dilimi seçilir), 3 temadan biri.
   Önizleme görür, onaylar, linkini alır. "Send on WhatsApp" ve "Copy link".
   Açılıştan önce düzenleyebileceği ayrı bir gizli link de verilir.
4. `/p/<tahmin edilemez kod>` Alanın sayfası:
   - Önce: "Emma, something is waiting for you", geri sayım, kapalı zarf.
   - 00:00'da: havai fişek, zarf açılır, fotoğraflar tek tek, sonra mesaj.
   - Sonra: istediği zaman tekrar izler. Altta küçük "Make one for someone".

## EN ÖNEMLİ KURALLAR
- Açılış saatini sunucu belirlesin. Telefon saatini ileri almak sayfayı açmasın.
- Açılmadan önce mesaj ve fotoğraflar tarayıcıya hiç gönderilmesin. Sayfa kodunda,
  ağ isteklerinde ve link önizlemesinde görünmesin.
- Saat dilimi IANA adıyla tutulsun (Europe/Istanbul gibi). Formda "Opens at 00:00
  in Istanbul" diye göster, alıcı onaylasın.
- Seçilen şehirde gece yarısı geçtiyse uyar ve hemen açılmasını öner.

## ÖDEME
- Satış Gumroad'da. Kart bilgisi sitede hiç istenmesin.
- Gumroad lisans anahtarını sunucuda doğrula. Güncel API belgesini oku, ezbere yazma.
- Bir anahtar = bir sayfa. İade edilen anahtar yeni sayfa açamasın.
- Yedek: elle tek kullanımlık kod üretilebilen korumalı bir yönetim sayfası.
- Gizli anahtarları depoya yazma, gerektiğinde güvenli yere girilmesini iste.

## FOTOĞRAF VE GİZLİLİK
- JPG, PNG, WebP; iPhone HEIC için de çözüm bul ya da açık uyarı göster.
- Tarayıcıda küçült, konum gibi EXIF bilgilerini sil. Türü ve boyutu sunucuda da
  denetle. Fotoğraf adresleri herkese açık olmasın.
- Sayfalar arama motoruna kapalı. Açılıştan 30 gün sonra sayfa ve fotoğraflar silinsin.
- Alıcı "I have permission to use these photos" kutusunu işaretlesin.
- Her sayfada "Report" linki, yönetimde sayfa kapatma. Girilen metin HTML olarak
  çalışmasın. Form istekleri sınırlı olsun.

## GÖRÜNÜM
- Önce telefon. Gece mavisi klişesine düşme, sıcak, kutlama hissi veren özgün tasarım.
- Açılış anı en güzel yer olsun, emeğin çoğunu oraya ver.
- Müzik: kendin üret ya da CC0 ses kullan, lisansı yaz. Dokunmadan ses çalma.
- Link önizlemesi merak uyandırsın ama içeriği ele vermesin.
- Hareketi azalt ayarına uy.

## TEKNİK
- Cloudflare Workers + D1. Fotoğraflar R2'de; R2 kapalıysa söyle, KV ile çöz.
- Gün, saat, metin ve temalar "occasion" ayarından gelsin. Ocakta kod değiştirmeden
  Sevgililer Günü sürümüne çevrilecek.
- Ölç: tanıtımı gören, demoyu izleyen, satın almaya basan, sayfa yapan, sayfa açılan,
  alttaki "Make one" linkine basan. Kişiyi tanıtan veri tutma.

## TEST (sonuçlarını yaz)
- Test ortamında saati değiştirip gece yarısını İstanbul, New York ve Kahire için dene.
- Açılmadan önce ağ isteklerinde mesaj ve fotoğraf olmadığını göster.
- Aynı anahtarla ikinci sayfa açılmıyor. Yanlış anahtar anlaşılır hata veriyor.
- 5 fotoğrafı gerçek telefon boyutunda yükle. iPhone ve Android genişliğinde bak.
- Test edilemeyeni açıkça söyle.

## SIRA
Önce /demo ve açılış anı. Linki ver, onayı bekle. Sonra /create, sonra /.
Canlıya almadan önce onay al.

## SAHİBİNDEN ZAMANI GELİNCE İSTENECEK
Cloudflare erişimi, Gumroad ürün linki ve kimliği, iletişim e-postası (kişisel olmasın).
