// منبع واحد فهرست مدل‌های هوش مصنوعی (worker و فرانت‌اند هر دو از همین فایل می‌خوانند)
// تأییدشده با مستندات رسمی OpenAI: https://developers.openai.com/api/docs/models/all
// خانوادهٔ GPT‑6.2: astra (قوی‌ترین) و sol (پیش‌فرض روزمره)
// خانوادهٔ GPT‑6 پیشین: terra (سریع) و luna (اقتصادی)

export interface AiModelOption {
  id: string;
  label: string;
  tier: string;
  note: string;
}

export const AI_MODELS: AiModelOption[] = [
  {
    id: 'gpt-6.2-sol',
    label: 'GPT‑6.2 Sol',
    tier: 'پیشنهادی',
    note: 'بهترین توازن هوش و هزینه برای کار روزمره سازمانی',
  },
  {
    id: 'gpt-6.2-astra',
    label: 'GPT‑6.2 Astra',
    tier: 'قوی‌ترین',
    note: 'دقیق‌ترین پاسخ برای تحلیل‌های پیچیده و گزارش‌های مدیریتی',
  },
  {
    id: 'gpt-6.1-terra',
    label: 'GPT‑6.1 Terra',
    tier: 'سریع',
    note: 'پاسخ سریع‌تر با هزینه کمتر برای پرسش‌های ساده',
  },
  {
    id: 'gpt-6-luna',
    label: 'GPT‑6 Luna',
    tier: 'اقتصادی',
    note: 'کم‌هزینه‌ترین گزینه برای حجم بالای پرسش',
  },
];

/** مدل پیش‌فرض: همان مدلی که OpenAI به‌عنوان گزینهٔ روزمره معرفی می‌کند */
export const AI_DEFAULT_MODEL = AI_MODELS[0].id;

/** شناسه‌های مجاز برای انتخاب کاربر */
export const AI_ALLOWED_MODELS = AI_MODELS.map((model) => model.id);
