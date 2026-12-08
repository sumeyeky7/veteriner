// Google Gemini REST API ile konuşan servis.
// Belge: https://ai.google.dev/api/generate-content
import { getApiKey, getModel } from './settings';

const BASE = 'https://generativelanguage.googleapis.com/v1beta';

const TIMEOUT_MS = 30000;

/** İstek gönderip JSON yanıtı okur; 30 saniyede bitmezse iptal eder. */
async function request(url, options) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    const data = await res.json().catch(() => null);
    if (controller.signal.aborted) throw new Error('timeout');
    return { res, data };
  } catch {
    throw new Error(controller.signal.aborted
      ? 'Gemini 30 saniye içinde yanıt vermedi. İnternet bağlantınızı kontrol edip tekrar deneyin.'
      : 'İnternet bağlantısı yok veya Gemini sunucusuna ulaşılamadı.');
  } finally {
    clearTimeout(timer);
  }
}

/** Hata yanıtlarını anlaşılır Türkçe mesajlara çevirir. */
function explainError(status, data) {
  const msg = data?.error?.message || '';
  if (status === 400 && /api key/i.test(msg)) return 'API anahtarı geçersiz. Ayarlar ekranından anahtarı kontrol edin.';
  if (status === 403) return 'Bu API anahtarının Gemini erişim izni yok. Ayarlar ekranından anahtarı kontrol edin.';
  if (status === 404) return 'Seçili model bulunamadı. Ayarlar ekranında "Modelleri Listele" ile başka bir model seçin.';
  if (status === 429) return 'Kullanım kotası doldu. Bir süre bekleyip tekrar deneyin.';
  if (status >= 500) return 'Gemini servisi şu anda yanıt vermiyor. Biraz sonra tekrar deneyin.';
  return msg || `Yapay zekâ isteği başarısız oldu (${status}).`;
}

/**
 * Gemini'ye mesaj gönderir ve yanıt metnini döndürür.
 * @param {string} system  Modelin nasıl davranacağını anlatan talimat
 * @param {{role:'user'|'model', text:string}[]} history  Konuşma geçmişi
 */
export async function askGemini({ system, history }) {
  const apiKey = await getApiKey();
  if (!apiKey) throw new Error('Gemini API anahtarı girilmemiş. Lütfen Ayarlar ekranından ekleyin.');
  const model = await getModel();

  const { res, data } = await request(`${BASE}/models/${encodeURIComponent(model)}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      // Ekrandaki hata balonları konuşma geçmişi olarak gönderilmez
      contents: history.filter((m) => m.role !== 'error')
        .map((m) => ({ role: m.role === 'user' ? 'user' : 'model', parts: [{ text: m.text }] })),
      generationConfig: { temperature: 0.6 },
    }),
  });
  if (!res.ok) throw new Error(explainError(res.status, data));

  const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text).filter(Boolean).join('');
  if (!text) {
    if (data?.promptFeedback?.blockReason) throw new Error('İstek güvenlik filtresine takıldı. Soruyu farklı ifade edin.');
    throw new Error('Yapay zekâdan boş yanıt geldi. Tekrar deneyin.');
  }
  return text;
}

/** Anahtarın erişebildiği, metin üretebilen modelleri listeler. */
export async function listModels(apiKeyOverride) {
  const apiKey = apiKeyOverride || (await getApiKey());
  if (!apiKey) throw new Error('Önce API anahtarını girin.');
  const { res, data } = await request(`${BASE}/models?pageSize=200`, { headers: { 'x-goog-api-key': apiKey } });
  if (!res.ok) throw new Error(explainError(res.status, data));
  return (data?.models || [])
    .filter((m) => m.supportedGenerationMethods?.includes('generateContent') && /gemini/i.test(m.name))
    .map((m) => ({ value: m.name.replace(/^models\//, ''), label: m.displayName || m.name, sub: m.name.replace(/^models\//, '') }));
}

// ---------------------------------------------------------------------------
// Uygulamadaki hazır yapay zekâ görevleri için talimatlar
// ---------------------------------------------------------------------------
const SAFETY = 'Kesin teşhis koyma; olasılıkları belirt ve son kararın veteriner hekime ait olduğunu hatırlat. ' +
  'Acil durum belirtisi (solunum güçlüğü, şiddetli kanama, bilinç kaybı, zehirlenme şüphesi) varsa hemen kliniğe başvurulmasını öner. ' +
  'Her zaman Türkçe, kısa ve maddeler hâlinde yanıt ver.';

export const SYSTEM_ASSISTANT =
  'Sen VetCare veteriner kliniğinin yapay zekâ asistanısın. Klinik personeline hayvan sağlığı, aşı takvimleri, ' +
  'bakım, beslenme ve hasta sahibine yapılacak bilgilendirmeler konusunda yardımcı olursun. ' + SAFETY;

export const SYSTEM_SUMMARY =
  'Sen bir veteriner kliniğinde hasta dosyalarını özetleyen asistansın. Verilen kayıtlara dayanarak: ' +
  '1) Genel sağlık durumu özeti, 2) Dikkat edilmesi gereken noktalar, 3) Aşı takibi (geciken/yaklaşan), ' +
  '4) Önerilen sonraki adımlar başlıklarıyla kısa bir özet hazırla. Kayıtta olmayan bilgiyi uydurma. ' + SAFETY;

export const SYSTEM_PRE_ASSESSMENT =
  'Sen bir veteriner hekime muayene sırasında yardımcı olan asistansın. Verilen tür, yaş ve şikâyete göre: ' +
  '1) Olası nedenler (en olasıdan başlayarak), 2) Önerilen muayene/tetkikler, 3) Sorulması gereken sorular ' +
  'başlıklarıyla kısa bir ön değerlendirme yap. ' + SAFETY;
