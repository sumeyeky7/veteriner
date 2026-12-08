# VetCare — Hata Analizi ve Çözüm Planı

> Hazırlanma tarihi: 08.12.2026
> Durum: **Kod düzeltmeleri uygulandı.** Telefonda Expo Go ile açma testi henüz yapılmadı. Ayrıntı: [Bölüm 4](#4-uygulanan-düzeltmeler-08122026).

---

## 1. Expo Go hatası

### 1.1 Yapılan testler

| Test | Sonuç | Anlamı |
|---|---|---|
| `npx expo export --platform android` | ✅ 982 dosya hatasız paketlendi | Kodda uygulamayı çökerten bir yazım veya derleme hatası yok |
| `npx expo-doctor` | ✅ 20 kontrolün 19'u geçti | Paket sürümleri Expo SDK 58 ile uyumlu. Geçemeyen tek kontrol internet kesintisi (TLS hatası) yüzünden çalışmadı |
| `npx expo start` | ✅ Sunucu `localhost:8081` üzerinde açıldı | Bilgisayar tarafı çalışıyor |

**Sonuç:** Sorun koddan değil, **telefon ile bilgisayar arasındaki bağlantıdan** kaynaklanıyor.

### 1.2 Hatanın nedeni (açıklama)

Expo Go şöyle çalışır:

1. Bilgisayarda `npx expo start` bir sunucu açar (Metro, port **8081**).
2. QR kodda bilgisayarın ağ adresi bulunur (ör. `exp://172.20.10.14:8081`).
3. Telefondaki Expo Go bu adrese **ağ üzerinden** bağlanır ve uygulamayı indirir.

Bu zincirin herhangi bir halkası koparsa telefonda hata görünür. Bilgisayarda tespit edilen olası nedenler:

| Bulgu | Neden sorun olabilir? |
|---|---|
| Bilgisayarın Wi‑Fi'ı **"iPhone (2)" kişisel erişim noktasına** bağlı (IP: `172.20.10.14`) | Telefonun da aynı erişim noktasında olması ya da erişim noktasını açan iPhone'un kendisi olması gerekir. Erişim noktası bağlantısı zaman zaman kopabilir. |
| Expo sunucusuna bağlantı **TLS hatasıyla koptu** | İnternet kararsız. Bu durumda `--tunnel` seçeneği de sorun çıkarabilir. |
| **Windows Güvenlik Duvarı açık** | Node.js'e izin verilmemişse telefondan gelen istekleri engeller. Kuralları okumak için yönetici izni gerektiği için kontrol edilemedi. |
| iPhone'da Expo Go'nun **"Yerel Ağ" izni** gerekir | İzin kapalıysa telefon bilgisayardaki sunucuya hiç ulaşamaz. |

### 1.3 Hata mesajına göre çözüm

> ⚠️ Kesin teşhis için telefonda görünen **hata mesajının tam metni veya ekran görüntüsü** gerekiyor.

| Telefonda görünen mesaj | Çözüm |
|---|---|
| *"Could not connect to development server"* / *"The request timed out"* | 1) iPhone: **Ayarlar → Expo Go → Yerel Ağ** iznini aç. 2) Windows güvenlik duvarında **Node.js'e "Özel ağ" izni** ver. 3) Telefon ile bilgisayarın **aynı ağda** olduğunu kontrol et. 4) Gerekirse `npx expo start --lan --clear` komutunu dene. |
| *"Project is incompatible with this version of Expo Go"* | Telefondaki Expo Go'yu mağazadan **güncelle**. Gerekirse proje SDK sürümü Expo Go'ya uyumlu hâle getirilir (`npx expo install --fix`). |
| Uygulama açılıyor ama **kırmızı hata ekranı** çıkıyor | Kırmızı ekrandaki yazıya göre kod tarafında düzeltme yapılır. |

---

## 2. Kod incelemesinde bulunan sorunlar

İnceleme kapsamı: mobil uygulama ayrıntılı olarak, backend ana dosyaları kısaca incelendi. Web arayüzü (`frontend/src`) satır satır incelenmedi.

### Mobil (`mobile/`)

| # | Dosya | Sorun | Önem |
|---|---|---|---|
| M1 | `src/services/gemini.js` (satır 30 ve 60) | Gemini isteklerinde **zaman aşımı yok**. İnternet koparsa "Yazıyor..." yazısı sonsuza kadar ekranda kalır. | Orta |
| M2 | `src/screens/AssistantScreen.js` (satır 37) | Hayvan listesi sorgusunda hata yakalanmıyor (`.catch` yok). Hata olursa sessizce kaybolur. | Düşük |
| M3 | `AGENTS.md` | "Expo Router kullan" diyor ama proje **React Navigation** kullanıyor. Bu çelişki ileride yapay zekâ araçlarını yanlış yönlendirebilir. | Düşük |

Sağlam bulunan kısımlar: veritabanı tabloları ve ilişkileri (FOREIGN KEY), form doğrulamaları, API anahtarının SecureStore'da şifreli saklanması ve hata mesajlarının Türkçe olması.

### Backend (`backend/`)

| # | Dosya | Sorun | Önem |
|---|---|---|---|
| B1 | `db.js` (satır 161) | Varsayılan kullanıcı adı ve şifre `admin` / `admin123`. Ödev için kabul edilebilir ama README'de belirtilmeli. | Düşük |
| B2 | `routes/auth.js` (satır 13) | Hatalı giriş sayacı (`attempts`) bellekte süresiz büyüyebilir. | Düşük |

### Genel

| # | Sorun |
|---|---|
| G1 | Proje henüz bir git deposu değil. GitHub kurulumu ayrı bir sohbette yapılıyor. |

---

## 3. Çözüm planı

| Adım | İş | İlgili madde |
|---|---|---|
| 1 | Telefondaki hata mesajını öğrenip yukarıdaki tabloya göre Expo Go bağlantısını düzeltmek. Uygulamanın telefonda açıldığını birlikte doğrulamak. | Bölüm 1 |
| 2 | Gemini isteklerine 30 saniyelik zaman aşımı (`AbortController`) ve anlaşılır bir hata mesajı eklemek. | M1 |
| 3 | Asistan ekranındaki veritabanı sorgusuna hata yakalama eklemek. | M2 |
| 4 | `AGENTS.md` dosyasına "Bu proje React Navigation kullanır" notunu eklemek. | M3 |
| 5 | `mobile/README.md` dosyasına erişim noktası, güvenlik duvarı ve Yerel Ağ izni ipuçlarını eklemek. Ana `README.md` dosyasına varsayılan giriş bilgisini ve "ilk girişte şifreyi değiştirin" notunu yazmak. | Bölüm 1, B1 |
| 6 | Hatalı giriş sayacına süresi dolan kayıtların temizlenmesini eklemek. | B2 |
| 7 | Son kontrol: `npx expo export` ve `npx expo-doctor` ile yeniden test etmek, uygulamayı telefonda Expo Go ile açmak. | Tümü |

> Not: GitHub kurulumu ve yükleme (G1) ayrı bir sohbette yapılıyor. Bu plan onun dışında tutuldu.

---

## 4. Uygulanan düzeltmeler (08.12.2026)

| Madde | Yapılan |
|---|---|
| M1 | Gemini isteklerine (sohbet ve model listesi) 30 saniyelik zaman aşımı ve anlaşılır hata mesajı eklendi. |
| M2 | Asistan ekranındaki hayvan listesi sorgusu hata verirse uyarı gösteriliyor. |
| M3 | `mobile/AGENTS.md` içindeki Expo Router talimatı React Navigation ile değiştirildi. |
| B1 | Ana `README.md` (Bölüm 4) varsayılan girişi ve şifre değiştirme notunu zaten içeriyor; değişiklik gerekmedi. |
| B2 | Hatalı giriş sayacında süresi dolan kayıtlar siliniyor. 5 dakika boyunca yeni hatalı deneme olmazsa sayaç sıfırlanır. |
| Bölüm 1 | `mobile/README.md` dosyasına bağlantı sorunu ipuçları eklendi. |
| Ek | Ekrandaki hata mesajları artık Gemini'ye konuşma geçmişi olarak gönderilmiyor. |
| Ek | `.claude/launch.json`, Node'u sabit kurulum yolu yerine `PATH` üzerinden çağırıyor. |

**Doğrulama:** API testi 34/34, `expo-doctor` 20/20, Android paketleme başarılı, web arayüzünün sayfaları hatasız açıldı. Gemini zaman aşımı sahte `fetch` ile denendi (gerçek API anahtarı kullanılmadı).

**Kalan:** Uygulamayı telefonda Expo Go ile açmak (Bölüm 1.3).

**Bağlantı ek testi:** SDK 58'de `npx expo start --tunnel` Expo hesabı istiyor. `npx expo start --tunnel ngrok` ile paketin tamamı tunnel üzerinden iki kez indirildi (yaklaşık 55 sn). `mobile/README.md` güncellendi.
