# TEKNOFEST Barkod & Stok Yönetim Sistemi

Tamamen tarayıcıda çalışan, kurulum gerektirmeyen barkod tabanlı stok takip sistemi.
Backend yoktur; veriler tarayıcının `localStorage`'ında saklanır ve JSON/CSV olarak
dışa/içe aktarılabilir. GitHub Pages'te doğrudan yayınlanabilir.

## Özellikler

- **Barkod / Stok** — USB barkod okuyucu (veya elle giriş) ile stok giriş/çıkış, miktar seçimi, son hareketler.
- **Ürünler** — ürün ekle / düzenle / sil, kategori, fiyat, stok ve min. stok eşiği; arama; JSON & CSV dışa/içe aktarım.
- **Etiket Yazdır** — ürüne barkod üret (EAN-13 geçerli kontrol hanesi) ve **Tanex TW-2021** formatına
  (A4, 3×7 = 21 etiket, 63.5 × 38.1 mm) hizalanmış yazdırılabilir etiket sayfası. Yazdırırken kenar boşluklarını "Yok", ölçeği %100 seçin.
- **Raporlar** — toplam ürün/adet/değer, düşük stok uyarıları, tüm hareket geçmişi.

## Kullanım

1. `index.html` dosyasını bir tarayıcıda açın — veya GitHub Pages linkine girin.
2. **Ürünler** sekmesinden ürün ekleyin (barkodu "Üret" ile oluşturabilirsiniz).
3. **Barkod / Stok** sekmesinde işlem türünü (Giriş/Çıkış) seçin, okuyucuyla okutun.
4. **Etiket Yazdır** ile ürün barkodlarını bastırın.
5. **Raporlar**'da stok durumunu ve geçmişi izleyin.

## USB barkod okuyucu notu

USB okuyucular klavye gibi davranır: barkodu "yazar" ve sonuna Enter ekler.
Sistem, Barkod/Stok ekranındaki giriş kutusuna otomatik odaklanır — okutmanız yeterli.

## Dosyalar

- `index.html` — arayüz
- `style.css` — görünüm
- `app.js` — tüm mantık (veri, barkod, stok, raporlar)

## Veri yedekleme

Veriler yalnızca o cihazın tarayıcısında tutulur. Düzenli olarak **JSON Dışa Aktar**
ile yedek alın; başka bir cihaza taşımak için o dosyayı **İçe Aktar** edin.

## GitHub Pages ile yayınlama

Bu klasör `kemalgumussoy.github.io` reposunun `teknofest/` altına konursa,
site `https://kemalgumussoy.github.io/teknofest/` adresinden yayınlanır.
