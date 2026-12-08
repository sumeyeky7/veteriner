# VetCare Mobil — Yapay Zekâ Destekli Veteriner Klinik Uygulaması

**React Native + Expo** ile geliştirilmiş, **Google Gemini** yapay zekâ destekli mobil veteriner klinik yönetim uygulaması.
**Expo Go** ile telefonda çalışır.

| Konu | Kullanılan |
|------|-----------|
| Mobil çatı | React Native 0.88, Expo SDK 58 |
| Sayfa geçişleri | React Navigation 7 (alt sekmeler + stack) |
| Veritabanı | `expo-sqlite` — veriler telefonda `vetcare.db` dosyasında, kalıcı |
| Yapay zekâ | Google Gemini REST API (`generateContent`) |
| Güvenli saklama | `expo-secure-store` — API anahtarı telefonda şifreli |

## Özellikler

- **Ana Sayfa:** toplam hayvan/sahip, bugünkü randevular, yaklaşan ve gecikmiş aşılar, hızlı işlemler.
- **Hayvanlar:** ekleme, düzenleme, silme, arama, türe göre filtre. Her hayvanın detay sayfasında muayene geçmişi, aşılar ve randevular bulunur.
- **Hayvan Sahipleri:** bir sahibe birden çok hayvan eklenebilir; hayvanı olan sahip silinemez.
- **Randevular:** Bugün / Yaklaşan / Geçmiş / Tümü sekmeleri. Durum (Bekliyor, Onaylandı, Tamamlandı, İptal) tek dokunuşla değişir. Aynı veterinere aynı saate ikinci randevu verilemez.
- **Muayene & Aşı:** muayene kaydı, aşı takibi (yaklaşan/gecikmiş), sonraki doz için hızlı tarih butonları.

### 🤖 Yapay zekâ özellikleri (Gemini)

1. **AI Asistan sekmesi:** sohbet tabanlı asistan. Üstten hasta seçilirse o hayvanın muayene ve aşı kayıtları bağlam olarak gönderilir ve yanıtlar o hastaya göre hazırlanır.
2. **Sağlık Özeti** (hayvan detayı): hayvanın tüm kayıtlarını özetler, geciken aşıları ve sonraki adımları belirtir.
3. **Ön Değerlendirme** (muayene formu): tür, yaş ve şikâyete göre olası nedenleri, önerilen tetkikleri ve sorulacak soruları listeler.

**Gizlilik:** Yapay zekâya sadece hayvanın tıbbi bilgileri gönderilir. Sahibin adı, telefonu ve adresi gönderilmez.
Yanıtların altında "kesin teşhis yerine geçmez" uyarısı vardır.

---

## 1. Kurulum (bilgisayarda, ilk seferde)

Gereken: **Node.js 22+**. `mobile` klasöründe terminal açıp çalıştırın:

```powershell
npm install
```

## 2. Telefonda çalıştırma (Expo Go)

1. Telefona **Expo Go** uygulamasını kurun (Google Play / App Store).

> **iPhone için giriş şart:** Bilgisayarda `npx expo login` ile, telefonda Expo Go içinde **aynı Expo hesabıyla** giriş yapın. Hesaplar farklıysa veya biri eksikse proje açılmaz ([ayrıntı](https://docs.expo.dev/troubleshooting/expo-go-sign-in-required)).

2. Bilgisayarda `mobile` klasöründe:

```powershell
npx expo start
```

3. Terminalde çıkan **QR kodu** okutun:
   - **Android:** Expo Go uygulamasının içindeki "Scan QR code" ile.
   - **iPhone:** Kamera uygulamasıyla.
4. Telefon ile bilgisayar **aynı Wi-Fi ağında** olmalıdır. Farklı ağdaysanız, yurt/okul gibi ortak bir ağdaysanız (cihazların birbirine erişmesi engellenebilir) veya bağlanamıyorsanız:

```powershell
npx expo start --tunnel ngrok
```

İlk seferde `@expo/ngrok` paketini kurmayı sorarsa onaylayın. (`ngrok` yazmadan sadece `--tunnel` kullanmak Expo hesabıyla giriş ister.) Tunnel yavaş olabilir; ilk açılış bir dakikayı bulabilir.

### Telefon bağlanamıyorsa ("Could not connect to development server")

1. **iPhone:** Ayarlar → Expo Go → **Yerel Ağ** iznini açın.
2. **Windows Güvenlik Duvarı:** Node.js'e **Özel ağ** izni verin.
3. **Kişisel erişim noktası:** Bilgisayar telefonun erişim noktasına bağlıysa, Expo Go o telefonda veya aynı erişim noktasındaki başka bir telefonda çalışmalıdır. Bağlantı koparsa yeniden bağlanıp sunucuyu yeniden başlatın.
4. Önbelleği temizleyerek yerel ağ modunda deneyin:

```powershell
npx expo start --lan --clear
```

*"Project is incompatible with this version of Expo Go"* mesajı çıkarsa telefondaki Expo Go'yu mağazadan güncelleyin.

## 3. Gemini API anahtarı (yapay zekâ için)

1. https://aistudio.google.com/apikey adresinde Google hesabınızla **API anahtarı oluşturun** (ücretsiz kullanım kotası vardır).
2. Uygulamada **Ayarlar** sekmesi → anahtarı yapıştırın → **Test Et**.
3. "Bağlantı başarılı" görürseniz hazır. Model hatası alırsanız **Modelleri Listele** ile başka bir model seçin.

> Anahtar koda yazılmaz; yalnızca telefonda şifreli saklanır. Projeyi paylaşırken anahtarınız paylaşılmaz.

## 4. Expo Go ile yayınlama (kalıcı bağlantı)

`npx expo start` ile açılan QR kod, yalnızca bilgisayarınız açıkken çalışır. Bilgisayar kapalıyken de açılabilen kalıcı bir sürüm için **EAS Update** kullanılır.

> **Dikkat:** Expo Go, EAS Update ile yayınlanan projeyi yalnızca **proje sahibine veya ekip üyelerine** açar ([duyuru](https://expo.dev/changelog/expo-go-loading-changes-may-2026)). Hocanız gibi başka bir kişi bu QR kodla açamaz. Bunun yerine projeyi kendi bilgisayarında çalıştırabilir (Bölüm 2) veya Android için [APK paylaşabilirsiniz](https://docs.expo.dev/build/internal-distribution/).

1. https://expo.dev adresinde ücretsiz bir **Expo hesabı** oluşturun.
2. `mobile` klasöründe sırasıyla:

```powershell
npx eas-cli@latest login
```

```powershell
npx eas-cli@latest update:configure
```

```powershell
npx eas-cli@latest update --branch production --message "VetCare ilk sürüm"
```

3. Komut bittiğinde terminalde bir **expo.dev bağlantısı** çıkar. Bu sayfada (proje → Updates) güncellemenin **Expo Go ile açma QR kodu** bulunur.

## 5. Proje yapısı

```
mobile/
├── App.js                      # Navigasyon + SQLiteProvider
├── app.json                    # Uygulama adı, ikon, eklentiler
└── src/
    ├── db/database.js          # Tablolar, ilişkiler (FOREIGN KEY), örnek veriler
    ├── services/gemini.js      # Gemini API istekleri ve yapay zekâ talimatları
    ├── services/animalContext.js # Hasta kayıtlarını AI için metne çevirir
    ├── services/settings.js    # API anahtarı ve model (SecureStore)
    ├── components/ui.js        # Kart, buton, form alanı, seçim listesi
    ├── hooks/useFocusLoad.js   # Ekran açılınca verileri yenileme
    ├── utils/format.js         # Tarih/metin yardımcıları
    └── screens/                # 13 ekran
```

## 6. Veritabanı

| Tablo | İlişki |
|-------|--------|
| `owners` | 1 sahip → N hayvan |
| `animals` | `owner_id → owners.id` (RESTRICT: hayvanı olan sahip silinemez) |
| `appointments` | `animal_id → animals.id` (CASCADE) |
| `examinations` | `animal_id → animals.id` (CASCADE) |
| `vaccinations` | `animal_id → animals.id` (CASCADE) |

İlk açılışta örnek veriler yüklenir. **Ayarlar → Verileri Sıfırla** ile başa dönülebilir.
