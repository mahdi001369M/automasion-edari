// منطق خالص آمادگی اتصال سامانه‌های بیرونی و هشدارهای هوشمند.
// این توابع به پایگاه‌داده یا شبکه وابسته نیستند و مستقیم تست می‌شوند.

const text = (value) => String(value ?? '').trim();

const SEVERITY_RANK = { high: 0, medium: 1, low: 2 };

/**
 * وضعیت آمادگی اتصال به سامانه‌های مرتبط را بر اساس متغیرهای امن سرور و تنظیمات سازمان می‌سازد.
 * هرگز مقدار هیچ کلیدی را برنمی‌گرداند؛ فقط «تنظیم شده / نشده» را گزارش می‌کند.
 */
export function integrationReadiness(env = {}, settings = {}, context = {}) {
  const activeTokens = Number(context.activeTokens || 0);
  const hasEnv = (key) => Boolean(text(env[key]));
  const hasSetting = (key) => Boolean(text(settings[key]));

  const items = [];
  const add = (id, title, category, checks, note, docs = []) => {
    const missing = checks.filter((check) => !check.ok).map((check) => check.label);
    const status = missing.length === 0 ? 'ready' : missing.length === checks.length ? 'missing' : 'partial';
    items.push({ id, title, category, status, ready: status === 'ready', missing, note, docs });
  };

  add('moadian', 'سامانهٔ مؤدیان و صورتحساب الکترونیک', 'مالیاتی', [
    { label: 'شناسهٔ یکتای مؤدی', ok: hasSetting('moadian_taxpayer_id') },
    { label: 'شناسهٔ حافظهٔ مالی', ok: hasSetting('moadian_memory_id') },
    { label: 'کلید خصوصی امضا (MOADIAN_PRIVATE_KEY)', ok: hasEnv('MOADIAN_PRIVATE_KEY') },
    { label: 'گواهی امضای الکترونیک (MOADIAN_CERTIFICATE)', ok: hasEnv('MOADIAN_CERTIFICATE') },
  ], 'شناسه‌ها را در فرم زیر ذخیره کنید و کلید و گواهی را در Sites → Secrets قرار دهید. خروجی آمادهٔ ارسال از /api/v1/gg_invoices_v1 در دسترس است.',
  ['POST /api/v1/gg_invoices_v1', 'Authorization: Bearer <token>']);

  add('accounting', 'نرم‌افزار حسابداری', 'مالی', [
    { label: 'نوع نرم‌افزار حسابداری', ok: hasSetting('accounting_system') },
    { label: 'نشانی سرویس حسابداری', ok: hasSetting('accounting_endpoint') },
    { label: 'کلید دسترسی حسابداری (ACCOUNTING_API_KEY)', ok: hasEnv('ACCOUNTING_API_KEY') },
  ], 'همگام‌سازی دوطرفه از مسیر /api/v1 با توکن انجام می‌شود. برای دریافت داده از حسابداری، کلید سرویس را در Secrets بگذارید.');

  add('sms', 'درگاه پیامک', 'ارتباطی', [
    { label: 'نشانی درگاه پیامک', ok: hasSetting('sms_gateway') },
    { label: 'شمارهٔ فرستنده', ok: hasSetting('sms_sender') },
    { label: 'کلید درگاه پیامک (SMS_API_KEY)', ok: hasEnv('SMS_API_KEY') },
  ], 'پیام‌ها در صف سرور ثبت می‌شوند و پس از تنظیم کلید، ارسال واقعی انجام می‌شود.');

  add('email', 'رایانامهٔ سازمانی', 'ارتباطی', [
    { label: 'میزبان SMTP', ok: hasSetting('smtp_host') },
    { label: 'نشانی فرستنده', ok: hasSetting('smtp_from') },
    { label: 'رمز SMTP (SMTP_PASSWORD)', ok: hasEnv('SMTP_PASSWORD') },
  ], 'صف رایانامه از همین سامانه پر می‌شود و ارسال با SMTP سازمانی انجام می‌شود.');

  add('telegram', 'ربات تلگرام', 'ارتباطی', [
    { label: 'شناسهٔ گفت‌وگو/کانال', ok: hasSetting('telegram_chat_id') },
    { label: 'توکن ربات (TELEGRAM_BOT_TOKEN)', ok: hasEnv('TELEGRAM_BOT_TOKEN') },
  ], 'برای اعلان خرابی و تأیید سریع، ربات را به کانال مدیران متصل کنید.');

  add('whatsapp', 'واتساپ کسب‌وکار', 'ارتباطی', [
    { label: 'شناسهٔ شمارهٔ کسب‌وکار', ok: hasSetting('whatsapp_phone_id') },
    { label: 'توکن دسترسی (WHATSAPP_TOKEN)', ok: hasEnv('WHATSAPP_TOKEN') },
  ], 'پیام‌های تأیید و یادآوری از طریق API واتساپ کسب‌وکار ارسال می‌شود.');

  add('ai', 'دستیار هوشمند فارسی', 'هوشمند', [
    { label: 'کلید سرویس هوش مصنوعی (AI_API_KEY یا OPENAI_API_KEY)', ok: hasEnv('AI_API_KEY') || hasEnv('OPENAI_API_KEY') },
  ], 'پس از تنظیم کلید، خلاصه‌سازی، استخراج اطلاعات نامه و قرارداد و جست‌وجوی گفت‌وگویی فعال می‌شود.');

  add('push', 'اعلان مرورگر (Web Push)', 'ارتباطی', [
    { label: 'کلید عمومی VAPID (VAPID_PUBLIC_KEY)', ok: hasEnv('VAPID_PUBLIC_KEY') },
    { label: 'کلید خصوصی VAPID (VAPID_PRIVATE_KEY)', ok: hasEnv('VAPID_PRIVATE_KEY') },
  ], 'برای اعلان لحظه‌ای روی گوشی و مرورگر، هر دو کلید را در Secrets تنظیم کنید.');

  add('weighbridge', 'باسکول و سامانه‌های بیرونی (API)', 'عملیاتی', [
    { label: 'توکن دسترسی فعال (طلبات/انجام شود)', ok: activeTokens > 0 },
  ], 'با ساخت توکن دسترسی در همین صفحه، باسکول و سامانه‌های بیرونی می‌توانند رکورد ثبت و خوانده کنند.',
  ['POST /api/v1/gg_weighbridge_v1', 'GET /api/v1/gg_weighbridge_v1']);

  return items;
}

/** ساخت هشدارهای هوشمند از رکوردهای مجموعه‌ها (فقط رکوردهای در اختیار کاربر) */
export function buildInsights(collections = {}) {
  const alerts = [];
  const rows = (name) => (Array.isArray(collections[name]) ? collections[name] : []);
  const push = (alert) => {
    if (alert && alert.id && alert.title) alerts.push(alert);
  };

  for (const row of rows('gg_warehouse_v1')) {
    const qty = Number(row.qty);
    const min = Number(row.min);
    const critical = row.status === 'critical' || (Number.isFinite(qty) && qty <= 0);
    const low = row.status === 'low' || (Number.isFinite(qty) && Number.isFinite(min) && min > 0 && qty <= min);
    if (!critical && !low) continue;
    push({
      id: `stock:${row.id}`, severity: critical ? 'high' : 'medium', category: 'انبار',
      title: critical ? 'کمبود بحرانی موجودی' : 'کمبود موجودی',
      detail: `${text(row.item) || 'کالا'} — موجودی ${qty || 0} از حد ${min || 0}`,
      link: '/warehouse', collection: 'gg_warehouse_v1', recordId: row.id,
    });
  }

  for (const row of rows('gg_licenses_v1')) {
    if (!['expiring', 'expired'].includes(String(row.status || ''))) continue;
    push({
      id: `license:${row.id}`, severity: row.status === 'expired' ? 'high' : 'medium', category: 'مجوزها',
      title: row.status === 'expired' ? 'مجوز منقضی شده' : 'مجوز نزدیک انقضا',
      detail: `${text(row.title) || 'مجوز'} — ${text(row.holder) || 'دارنده نامشخص'}`,
      link: '/licenses', collection: 'gg_licenses_v1', recordId: row.id,
    });
  }

  for (const row of rows('gg_cmms_v1')) {
    if (String(row.status || '') !== 'overdue') continue;
    push({
      id: `maintenance:${row.id}`, severity: 'high', category: 'تعمیرات',
      title: 'دستور کار عقب‌افتاده', detail: `${text(row.asset) || 'تجهیز'} — ${text(row.owner) || 'بدون مسئول'}`,
      link: '/maintenance', collection: 'gg_cmms_v1', recordId: row.id,
    });
  }

  for (const row of rows('gg_expiry_v1')) {
    if (!['near', 'expired', 'blocked'].includes(String(row.status || ''))) continue;
    push({
      id: `expiry:${row.id}`, severity: row.status === 'near' ? 'medium' : 'high', category: 'انقضا',
      title: row.status === 'expired' ? 'ماده منقضی شده' : row.status === 'blocked' ? 'ماده مسدود شده' : 'نزدیک انقضا',
      detail: `${text(row.item) || 'ماده'} — لات ${text(row.lot) || '—'} در ${text(row.warehouse) || 'انبار'}`,
      link: '/expiry', collection: 'gg_expiry_v1', recordId: row.id,
    });
  }

  for (const row of rows('gg_trace_v1')) {
    if (!['hold', 'recalled'].includes(String(row.status || ''))) continue;
    push({
      id: `trace:${row.id}`, severity: 'high', category: 'ردیابی بچ',
      title: row.status === 'recalled' ? 'بچ جمع‌آوری شده' : 'بچ متوقف و قرنطینه',
      detail: `بچ ${text(row.batch) || '—'} — ${text(row.product) || 'محصول'}`,
      link: '/batch-trace', collection: 'gg_trace_v1', recordId: row.id,
    });
  }

  for (const row of rows('gg_cold_chain_v1')) {
    if (String(row.status || '') !== 'alarm') continue;
    push({
      id: `cold:${row.id}`, severity: 'high', category: 'زنجیره سرد',
      title: 'هشدار دمای خارج از محدوده',
      detail: `${text(row.point) || 'نقطه'} — دما ${text(row.temp) || '—'} در برابر محدوده ${text(row.minLimit) || '—'} تا ${text(row.maxLimit) || '—'}`,
      link: '/cold-chain', collection: 'gg_cold_chain_v1', recordId: row.id,
    });
  }

  for (const row of rows('gg_milk_intake_v1')) {
    if (String(row.status || '') !== 'rejected') continue;
    push({
      id: `milk:${row.id}`, severity: 'medium', category: 'شیر خام',
      title: 'محمولهٔ شیر رد شد', detail: `${text(row.farm) || 'دامداری'} — تانکر ${text(row.tanker) || '—'}`,
      link: '/milk-intake', collection: 'gg_milk_intake_v1', recordId: row.id,
    });
  }

  for (const row of rows('gg_supplier_score_v1')) {
    if (String(row.status || '') !== 'risk') continue;
    push({
      id: `supplier:${row.id}`, severity: 'medium', category: 'تأمین‌کننده',
      title: 'امتیاز پایین تأمین‌کننده', detail: `${text(row.supplier) || 'تأمین‌کننده'} — امتیاز ${text(row.score) || '—'}`,
      link: '/supplier-scorecard', collection: 'gg_supplier_score_v1', recordId: row.id,
    });
  }

  // تشخیص ناهنجاری: شماره/کد تکراری در مجموعه‌های کلیدی
  const duplicates = [
    ['gg_letters_v1', 'number', 'شمارهٔ نامه', '/letters'],
    ['gg_contracts_v1', 'number', 'شمارهٔ قرارداد', '/contracts'],
    ['gg_budget_v1', 'code', 'کد بودجه', '/budget'],
    ['gg_trace_v1', 'batch', 'کد بچ', '/batch-trace'],
  ];
  for (const [collection, key, label, link] of duplicates) {
    const groups = new Map();
    for (const row of rows(collection)) {
      const value = text(row[key]);
      if (!value) continue;
      if (!groups.has(value)) groups.set(value, []);
      groups.get(value).push(row);
    }
    for (const [value, list] of groups) {
      if (list.length < 2) continue;
      push({
        id: `duplicate:${collection}:${value}`, severity: 'medium', category: 'ناهنجاری',
        title: `${label} تکراری`, detail: `${value} — ${list.length} رکورد`,
        link, collection, recordId: list[0].id,
      });
    }
  }

  return alerts.sort((a, b) => (SEVERITY_RANK[a.severity] ?? 9) - (SEVERITY_RANK[b.severity] ?? 9));
}
