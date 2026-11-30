// رجیستری ماژول‌های سازمانی توسعهٔ سامانه اتوماسیون اداری GOLDEN GROUP
// هر ماژول یک مجموعهٔ مستقل در پایگاه‌داده دارد و از همان مسیر ذخیره‌سازی موجود
// (کالکشن‌های /api/collections) استفاده می‌کند؛ بنابراین داده‌ها واقعی ذخیره می‌شوند
// ولی رکوردهای آغازین «نمونه» هستند و در رابط کاربری هم صریح علامت می‌خورند.
import type { LucideIcon } from 'lucide-react';
import {
  Wrench, Boxes, Car, Target, Headset, HardHat, FolderKanban, Wallet,
  ShieldAlert, BookOpen, BadgeCheck, UserCheck, Siren, MessageSquare, PenLine,
  Truck, Users,
} from 'lucide-react';

export type ImplState = 'ready' | 'partial' | 'pending';

export interface ImplItem {
  label: string;
  state: ImplState;
  detail: string;
}

export interface StatusOption {
  value: string;
  label: string;
  tone: string;
  /** رکورد در جریان کار باز است */
  open?: boolean;
  /** رکورد نیازمند توجه/هشدار است */
  alert?: boolean;
}

export interface ModuleColumn {
  key: string;
  label: string;
  type?: 'text' | 'number' | 'cost' | 'date' | 'status';
}

export interface ModuleField {
  key: string;
  label: string;
  type?: 'text' | 'number' | 'date' | 'select';
  options?: string[];
  required?: boolean;
  placeholder?: string;
}

export type EnterpriseRecord = { id: string } & Record<string, string | number>;

export interface EnterpriseModule {
  id: string;
  path: string;
  title: string;
  subtitle: string;
  description: string;
  collection: string;
  icon: LucideIcon;
  accent: 'brand' | 'gold' | 'emerald' | 'blue' | 'red' | 'orange' | 'purple' | 'slate';
  columns: ModuleColumn[];
  fields: ModuleField[];
  statusOptions: StatusOption[];
  statusKey?: string;
  amountKey?: string;
  amountLabel?: string;
  seed?: EnterpriseRecord[];
  steps?: string[];
  guides?: { title: string; items: string[] }[];
  /** مواردی که هنوز پیاده‌سازی نشده‌اند؛ صادقانه نمایش داده می‌شوند */
  implExtra?: ImplItem[];
  related?: { to: string; label: string; note: string }[];
}

const pending = (label: string, detail: string): ImplItem => ({ label, state: 'pending', detail });
const partial = (label: string, detail: string): ImplItem => ({ label, state: 'partial', detail });

const factoriesField = { key: 'factory', label: 'مجموعه', type: 'select' as const, options: ['هلدینگ مرکزی', 'خوراک دام طلایی', 'خوراک دام بامزه', 'لبنی بامزه', 'کشاورزی', 'دامپروری'] };

export const enterpriseModules: EnterpriseModule[] = [
  {
    id: 'maintenance',
    path: '/maintenance',
    title: 'تعمیرات و نگهداری تجهیزات (CMMS)',
    subtitle: 'برنامهٔ پیشگیرانه، دستور کار و سابقهٔ خرابی ماشین‌آلات',
    description: 'ثبت تجهیز، برنامهٔ نگهداری پیشگیرانه، دستور کار اصلاحی و پیگیری توقف خط تولید.',
    collection: 'gg_cmms_v1',
    icon: Wrench,
    accent: 'orange',
    statusKey: 'status',
    amountKey: 'cost',
    amountLabel: 'هزینهٔ نگهداری',
    statusOptions: [
      { value: 'planned', label: 'برنامه‌ریزی‌شده', tone: 'blue', open: true },
      { value: 'running', label: 'در حال اجرا', tone: 'orange', open: true },
      { value: 'done', label: 'انجام‌شده', tone: 'emerald' },
      { value: 'overdue', label: 'عقب‌افتاده', tone: 'red', alert: true },
    ],
    columns: [
      { key: 'code', label: 'کد دستور کار' },
      { key: 'asset', label: 'تجهیز' },
      { key: 'type', label: 'نوع' },
      { key: 'factory', label: 'مجموعه' },
      { key: 'due', label: 'مهلت', type: 'date' },
      { key: 'owner', label: 'مسئول' },
      { key: 'cost', label: 'هزینه (تومان)', type: 'cost' },
      { key: 'status', label: 'وضعیت', type: 'status' },
    ],
    fields: [
      { key: 'asset', label: 'تجهیز', required: true, placeholder: 'مثال: اکسترودر خط ۲' },
      { key: 'type', label: 'نوع کار', type: 'select', options: ['پیشگیرانه', 'اصلاحی', 'اضطراری'] },
      factoriesField,
      { key: 'due', label: 'مهلت انجام', type: 'date', placeholder: '۱۴۰۴/۰۹/۱۵' },
      { key: 'owner', label: 'مسئول اجرا' },
      { key: 'cost', label: 'هزینهٔ برآوردی (تومان)', type: 'number' },
    ],
    steps: ['ثبت درخواست خرابی', 'تشخیص فنی', 'صدور دستور کار', 'اجرا و ثبت قطعات', 'تأیید و بستن دستور کار'],
    guides: [
      {
        title: 'قواعد نگهداری پیشگیرانه',
        items: ['بازرسی ماهانهٔ خطوط تولید', 'کالیبراسیون سالانهٔ ابزار دقیق', 'ثبت قطعات مصرفی روی دستور کار'],
      },
    ],
    implExtra: [pending('اتصال به خط تولید', 'خواندن خودکار ساعت کارکرد ماشین از PLC وصل نشده است')],
    related: [{ to: '/assets', label: 'اموال و تجهیزات', note: 'کارت تجهیز و کد اموال در ماژول موجود ثبت می‌شود' }],
  },
  {
    id: 'suppliers',
    path: '/suppliers',
    title: 'تأمین‌کنندگان و خرید',
    subtitle: 'پروندهٔ تأمین‌کننده، ارزیابی و سفارش خرید',
    description: 'این ماژول پرونده و ارزیابی تأمین‌کننده را پوشش می‌دهد؛ درخواست خرید همان مسیر موجود «خرید و تأمین» است.',
    collection: 'gg_suppliers_v1',
    icon: Truck,
    accent: 'gold',
    statusKey: 'status',
    amountKey: 'balance',
    amountLabel: 'ماندهٔ سفارش‌ها',
    statusOptions: [
      { value: 'active', label: 'فعال', tone: 'emerald' },
      { value: 'evaluating', label: 'در ارزیابی', tone: 'blue', open: true },
      { value: 'suspended', label: 'تعلیق', tone: 'red', alert: true },
    ],
    columns: [
      { key: 'name', label: 'تأمین‌کننده' },
      { key: 'category', label: 'گروه کالا' },
      { key: 'factory', label: 'مجموعه' },
      { key: 'rating', label: 'امتیاز', type: 'number' },
      { key: 'lastOrder', label: 'آخرین سفارش', type: 'date' },
      { key: 'balance', label: 'مانده (تومان)', type: 'cost' },
      { key: 'status', label: 'وضعیت', type: 'status' },
    ],
    fields: [
      { key: 'name', label: 'نام تأمین‌کننده', required: true },
      { key: 'category', label: 'گروه کالا', placeholder: 'ذرت و سویا، بسته‌بندی، قطعات' },
      factoriesField,
      { key: 'rating', label: 'امتیاز ارزیابی (۰ تا ۱۰۰)', type: 'number' },
      { key: 'balance', label: 'ماندهٔ سفارش (تومان)', type: 'number' },
    ],
    steps: ['درخواست خرید واحد', 'استعلام و انتخاب تأمین‌کننده', 'صدور سفارش خرید', 'دریافت و کنترل کیفیت', 'تسویه و ارزیابی'],
    guides: [
      {
        title: 'معیارهای ارزیابی',
        items: ['کیفیت کالا ۴۰٪', 'زمان تحویل ۳۰٪', 'قیمت ۲۰٪', 'پشتیبانی پس از فروش ۱۰٪'],
      },
    ],
    implExtra: [pending('استعلام خودکار', 'ارسال RFQ به پورتال تأمین‌کننده پیاده‌سازی نشده است')],
    related: [{ to: '/procurement', label: 'خرید و تأمین', note: 'درخواست‌های خرید موجود بدون تغییر باقی مانده‌اند' }],
  },
  {
    id: 'warehouse',
    path: '/warehouse',
    title: 'انبار و لجستیک',
    subtitle: 'موجودی، حد بحرانی و گردش کالا',
    description: 'کاردکس اقلام، نقطهٔ سفارش، موجودی در راه و ارزش ریالی انبار.',
    collection: 'gg_warehouse_v1',
    icon: Boxes,
    accent: 'brand',
    statusKey: 'status',
    amountKey: 'value',
    amountLabel: 'ارزش موجودی',
    statusOptions: [
      { value: 'ok', label: 'موجود', tone: 'emerald' },
      { value: 'low', label: 'کمبود', tone: 'orange', open: true, alert: true },
      { value: 'critical', label: 'بحرانی', tone: 'red', open: true, alert: true },
      { value: 'transit', label: 'در راه', tone: 'blue', open: true },
    ],
    columns: [
      { key: 'sku', label: 'کد کالا' },
      { key: 'item', label: 'شرح کالا' },
      { key: 'warehouse', label: 'انبار' },
      { key: 'qty', label: 'موجودی', type: 'number' },
      { key: 'min', label: 'حد بحرانی', type: 'number' },
      { key: 'value', label: 'ارزش (تومان)', type: 'cost' },
      { key: 'status', label: 'وضعیت', type: 'status' },
    ],
    fields: [
      { key: 'item', label: 'شرح کالا', required: true },
      { key: 'warehouse', label: 'انبار', type: 'select', options: ['انبار مرکزی', 'انبار طلایی', 'انبار بامزه', 'انبار لبنی'] },
      { key: 'qty', label: 'موجودی', type: 'number' },
      { key: 'min', label: 'حد بحرانی', type: 'number' },
      { key: 'value', label: 'ارزش ریالی (تومان)', type: 'number' },
    ],
    steps: ['رسید ورود', 'کنترل کیفیت', 'قفسه‌گذاری', 'حواله خروج', 'شمارش دوره‌ای'],
    guides: [
      {
        title: 'سیاست انبار',
        items: ['شمارش دوره‌ای ماهانه', 'سفارش خودکار در نقطهٔ سفارش', 'کنترل FIFO برای مواد فسادپذیر'],
      },
    ],
    implExtra: [pending('بارکد و RFID', 'ورود/خروج با اسکنر انبار متصل نیست')],
  },
  {
    id: 'fleet',
    path: '/fleet',
    title: 'ناوگان و خودروها',
    subtitle: 'خودرو، راننده، سوخت و سرویس دوره‌ای',
    description: 'پروندهٔ خودرو، مأموریت، سوخت و پیگیری سرویس و بیمه.',
    collection: 'gg_fleet_v1',
    icon: Car,
    accent: 'blue',
    statusKey: 'status',
    amountKey: 'cost',
    amountLabel: 'هزینهٔ ماهانه',
    statusOptions: [
      { value: 'active', label: 'در سرویس', tone: 'emerald' },
      { value: 'maintenance', label: 'تعمیرگاه', tone: 'orange', open: true },
      { value: 'idle', label: 'آماده به کار', tone: 'blue' },
      { value: 'grounded', label: 'متوقف', tone: 'red', alert: true },
    ],
    columns: [
      { key: 'plate', label: 'پلاک' },
      { key: 'vehicle', label: 'نوع خودرو' },
      { key: 'driver', label: 'راننده' },
      { key: 'km', label: 'کارکرد (کیلومتر)', type: 'number' },
      { key: 'service', label: 'سرویس بعدی', type: 'date' },
      { key: 'cost', label: 'هزینهٔ ماه (تومان)', type: 'cost' },
      { key: 'status', label: 'وضعیت', type: 'status' },
    ],
    fields: [
      { key: 'plate', label: 'پلاک', required: true, placeholder: '۷۸ ع ۴۵۲ ایران ۱۱' },
      { key: 'vehicle', label: 'نوع خودرو', placeholder: 'کامیون، وانت، لیفتراک' },
      { key: 'driver', label: 'راننده' },
      { key: 'km', label: 'کارکرد (کیلومتر)', type: 'number' },
      { key: 'service', label: 'تاریخ سرویس بعدی', type: 'date' },
    ],
    steps: ['درخواست مأموریت', 'تخصیص خودرو و راننده', 'ثبت مسیر و سوخت', 'بازگشت و کنترل', 'سرویس دوره‌ای'],
    implExtra: [pending('ردیابی GPS', 'موقعیت زندهٔ خودروها به سامانه متصل نیست')],
  },
  {
    id: 'performance',
    path: '/performance',
    title: 'عملکرد کارکنان و KPI',
    subtitle: 'ارزیابی دوره‌ای، شاخص‌ها و بازخورد',
    description: 'کارنامهٔ شاخص‌های کلیدی هر کارمند، امتیاز دوره و برنامهٔ بهبود.',
    collection: 'gg_performance_v1',
    icon: Target,
    accent: 'purple',
    statusKey: 'status',
    statusOptions: [
      { value: 'excellent', label: 'عالی', tone: 'emerald' },
      { value: 'good', label: 'خوب', tone: 'blue' },
      { value: 'improve', label: 'نیازمند بهبود', tone: 'orange', alert: true },
      { value: 'pending', label: 'ارزیابی‌نشده', tone: 'slate', open: true },
    ],
    columns: [
      { key: 'employee', label: 'کارمند' },
      { key: 'position', label: 'سمت' },
      { key: 'factory', label: 'مجموعه' },
      { key: 'period', label: 'دوره' },
      { key: 'score', label: 'امتیاز', type: 'number' },
      { key: 'status', label: 'نتیجه', type: 'status' },
    ],
    fields: [
      { key: 'employee', label: 'نام کارمند', required: true },
      { key: 'position', label: 'سمت' },
      factoriesField,
      { key: 'period', label: 'دورهٔ ارزیابی', placeholder: 'پاییز ۱۴۰۴' },
      { key: 'score', label: 'امتیاز (۰ تا ۱۰۰)', type: 'number' },
    ],
    steps: ['تعیین شاخص‌ها', 'ثبت دادهٔ عملکرد', 'خودارزیابی', 'ارزیابی مدیر', 'جلسهٔ بازخورد'],
    related: [{ to: '/hr', label: 'منابع انسانی', note: 'پروندهٔ پرسنلی و حضور و غیاب در ماژول موجود' }],
    implExtra: [partial('محاسبهٔ خودکار KPI', 'امتیاز دستی ثبت می‌شود؛ فرمول‌های وزنی هنوز اجرا نمی‌شوند')],
  },
  {
    id: 'crm',
    path: '/crm',
    title: 'مدیریت ارتباط با مشتری (CRM)',
    subtitle: 'سرنخ، مذاکره و فروش',
    description: 'قیف فروش، پروندهٔ مشتری و پیگیری سفارش‌های محصولات سه کارخانه.',
    collection: 'gg_crm_v1',
    icon: Users,
    accent: 'emerald',
    statusKey: 'stage',
    amountKey: 'value',
    amountLabel: 'ارزش فرصت‌ها',
    statusOptions: [
      { value: 'lead', label: 'سرنخ', tone: 'slate', open: true },
      { value: 'negotiation', label: 'مذاکره', tone: 'orange', open: true },
      { value: 'won', label: 'قرارداد', tone: 'emerald' },
      { value: 'lost', label: 'از دست رفته', tone: 'red' },
    ],
    columns: [
      { key: 'customer', label: 'مشتری' },
      { key: 'segment', label: 'بازار' },
      { key: 'city', label: 'شهر' },
      { key: 'owner', label: 'کارشناس' },
      { key: 'value', label: 'ارزش (تومان)', type: 'cost' },
      { key: 'stage', label: 'مرحله', type: 'status' },
    ],
    fields: [
      { key: 'customer', label: 'نام مشتری', required: true },
      { key: 'segment', label: 'بازار', type: 'select', options: ['دامداری', 'مرغداری', 'خرده‌فروشی', 'صنایع لبنی'] },
      { key: 'city', label: 'شهر' },
      { key: 'owner', label: 'کارشناس فروش' },
      { key: 'value', label: 'ارزش فرصت (تومان)', type: 'number' },
    ],
    steps: ['ثبت سرنخ', 'تماس و نیازسنجی', 'ارسال پیشنهاد قیمت', 'مذاکره', 'قرارداد و پیگیری وصول'],
    implExtra: [pending('پیامک و کمپین', 'ارسال پیام گروهی از سامانه انجام نمی‌شود')],
  },
  {
    id: 'servicedesk',
    path: '/servicedesk',
    title: 'میز خدمت فناوری اطلاعات',
    subtitle: 'کاتالوگ خدمت، SLA و درخواست تغییر',
    description: 'کانال رسمی درخواست‌های IT با زمان پاسخ متعهد؛ تیکت‌های جاری در ماژول پشتیبانی موجود ثبت می‌شوند.',
    collection: 'gg_servicedesk_v1',
    icon: Headset,
    accent: 'blue',
    statusKey: 'status',
    statusOptions: [
      { value: 'open', label: 'باز', tone: 'blue', open: true },
      { value: 'working', label: 'در دست اقدام', tone: 'orange', open: true },
      { value: 'waiting', label: 'منتظر کاربر', tone: 'slate', open: true },
      { value: 'resolved', label: 'حل شد', tone: 'emerald' },
      { value: 'breached', label: 'نقض SLA', tone: 'red', alert: true },
    ],
    columns: [
      { key: 'ticket', label: 'شماره' },
      { key: 'service', label: 'خدمت' },
      { key: 'requester', label: 'درخواست‌کننده' },
      { key: 'priority', label: 'اولویت' },
      { key: 'sla', label: 'SLA' },
      { key: 'owner', label: 'کارشناس' },
      { key: 'status', label: 'وضعیت', type: 'status' },
    ],
    fields: [
      { key: 'ticket', label: 'شماره تیکت', required: true },
      { key: 'service', label: 'خدمت', type: 'select', options: ['پشتیبانی نرم‌افزار', 'دسترسی و حساب', 'شبکه', 'سخت‌افزار', 'تغییر سامانه'] },
      { key: 'requester', label: 'درخواست‌کننده' },
      { key: 'priority', label: 'اولویت', type: 'select', options: ['کم', 'متوسط', 'بالا', 'فوری'] },
      { key: 'sla', label: 'زمان تعهد', placeholder: '۴ ساعت کاری' },
    ],
    steps: ['ثبت درخواست در کاتالوگ', 'تعیین سطح و اولویت', 'تخصیص کارشناس', 'اقدام و به‌روزرسانی', 'تأیید کاربر و بستن'],
    guides: [
      {
        title: 'کاتالوگ خدمت',
        items: ['حساب کاربری و دسترسی: ۱ روز کاری', 'مشکل نرم‌افزار: ۴ ساعت کاری', 'خرابی سخت‌افزار: ۸ ساعت کاری', 'تغییر سامانه: نیازمند تأیید کمیته'],
      },
    ],
    related: [{ to: '/support', label: 'پشتیبانی IT', note: 'فهرست و گردش تیکت‌ها همان صفحهٔ موجود است' }],
    implExtra: [pending('SLA خودکار', 'محاسبه و هشدار نقض SLA به‌صورت زمان‌بندی‌شده اجرا نمی‌شود')],
  },
  {
    id: 'hse',
    path: '/hse',
    title: 'ایمنی و بهداشت (HSE)',
    subtitle: 'حادثه، بازرسی و آموزش ایمنی',
    description: 'ثبت رخداد ایمنی، بازرسی دوره‌ای، اقدام اصلاحی و آموزش پرسنل.',
    collection: 'gg_hse_v1',
    icon: HardHat,
    accent: 'red',
    statusKey: 'status',
    statusOptions: [
      { value: 'reported', label: 'گزارش‌شده', tone: 'blue', open: true },
      { value: 'investigating', label: 'در بررسی', tone: 'orange', open: true },
      { value: 'closed', label: 'بسته شده', tone: 'emerald' },
      { value: 'critical', label: 'بحرانی', tone: 'red', alert: true },
    ],
    columns: [
      { key: 'code', label: 'کد' },
      { key: 'type', label: 'نوع' },
      { key: 'location', label: 'محل' },
      { key: 'date', label: 'تاریخ', type: 'date' },
      { key: 'severity', label: 'شدت' },
      { key: 'status', label: 'وضعیت', type: 'status' },
    ],
    fields: [
      { key: 'code', label: 'کد رخداد', required: true },
      { key: 'type', label: 'نوع', type: 'select', options: ['حادثه', 'شبه‌حادثه', 'بازرسی', 'آموزش'] },
      { key: 'location', label: 'محل' },
      { key: 'date', label: 'تاریخ', type: 'date' },
      { key: 'severity', label: 'شدت', type: 'select', options: ['کم', 'متوسط', 'شدید'] },
    ],
    steps: ['گزارش رخداد', 'ایمن‌سازی محل', 'بررسی علت ریشه‌ای', 'اقدام اصلاحی', 'آموزش و بستن پرونده'],
    implExtra: [pending('فرم موبایل میدانی', 'ثبت رخداد از موبایل بدون اتصال هنوز رابط اختصاصی ندارد')],
  },
  {
    id: 'projects',
    path: '/projects',
    title: 'پروژه‌ها و پیمانکاران',
    subtitle: 'پرتفوی پروژه، پیشرفت و صورت‌وضعیت',
    description: 'مدیریت پروژه‌های عمرانی و توسعه‌ای، پیمانکار و کنترل پیشرفت و بودجه.',
    collection: 'gg_projects_v1',
    icon: FolderKanban,
    accent: 'purple',
    statusKey: 'status',
    amountKey: 'budget',
    amountLabel: 'بودجهٔ پروژه‌ها',
    statusOptions: [
      { value: 'planning', label: 'برنامه‌ریزی', tone: 'slate', open: true },
      { value: 'active', label: 'در اجرا', tone: 'blue', open: true },
      { value: 'delayed', label: 'تأخیر', tone: 'orange', alert: true },
      { value: 'done', label: 'تحویل شده', tone: 'emerald' },
      { value: 'stopped', label: 'متوقف', tone: 'red', alert: true },
    ],
    columns: [
      { key: 'code', label: 'کد' },
      { key: 'project', label: 'پروژه' },
      { key: 'contractor', label: 'پیمانکار' },
      { key: 'progress', label: 'پیشرفت ٪', type: 'number' },
      { key: 'budget', label: 'بودجه (تومان)', type: 'cost' },
      { key: 'deadline', label: 'پایان', type: 'date' },
      { key: 'status', label: 'وضعیت', type: 'status' },
    ],
    fields: [
      { key: 'project', label: 'نام پروژه', required: true },
      { key: 'contractor', label: 'پیمانکار' },
      factoriesField,
      { key: 'progress', label: 'پیشرفت (٪)', type: 'number' },
      { key: 'budget', label: 'بودجه (تومان)', type: 'number' },
      { key: 'deadline', label: 'پایان قرارداد', type: 'date' },
    ],
    steps: ['تصویب توجیه فنی و اقتصادی', 'انتخاب پیمانکار', 'تنظیم قرارداد', 'کنترل پیشرفت', 'تحویل موقت و قطعی'],
    related: [{ to: '/tasks', label: 'وظایف و پروژه‌ها', note: 'وظایف اجرایی همان ماژول موجود است' }],
    implExtra: [pending('زمان‌بندی گانت', 'نمودار گانت و مسیر بحرانی پیاده‌سازی نشده است')],
  },
  {
    id: 'budget',
    path: '/budget',
    title: 'بودجه و هزینه‌ها',
    subtitle: 'بودجهٔ مصوب، مصرف و انحراف',
    description: 'بودجه‌ریزی سالانه به تفکیک مجموعه و واحد، کنترل مصرف و هشدار انحراف.',
    collection: 'gg_budget_v1',
    icon: Wallet,
    accent: 'gold',
    statusKey: 'status',
    amountKey: 'allocated',
    amountLabel: 'بودجهٔ مصوب',
    statusOptions: [
      { value: 'on-track', label: 'در محدودهٔ بودجه', tone: 'emerald' },
      { value: 'warning', label: 'نزدیک سقف', tone: 'orange', alert: true },
      { value: 'over', label: 'فراتر از بودجه', tone: 'red', alert: true },
      { value: 'draft', label: 'پیش‌نویس', tone: 'slate', open: true },
    ],
    columns: [
      { key: 'code', label: 'کد' },
      { key: 'title', label: 'سرفصل' },
      { key: 'factory', label: 'مجموعه' },
      { key: 'allocated', label: 'مصوب (تومان)', type: 'cost' },
      { key: 'spent', label: 'مصرف (تومان)', type: 'cost' },
      { key: 'status', label: 'وضعیت', type: 'status' },
    ],
    fields: [
      { key: 'title', label: 'سرفصل بودجه', required: true },
      factoriesField,
      { key: 'allocated', label: 'مبلغ مصوب (تومان)', type: 'number' },
      { key: 'spent', label: 'مصرف تا امروز (تومان)', type: 'number' },
      { key: 'period', label: 'دوره', placeholder: 'سال ۱۴۰۴' },
    ],
    steps: ['ابلاغ سقف بودجه', 'ثبت تعهد', 'کنترل مصرف', 'هشدار انحراف', 'اصلاح بودجه'],
    implExtra: [
      partial('اتصال به حسابداری', 'جمع مصرف از همین جدول می‌آید؛ همگام‌سازی با نرم‌افزار مالی انجام نشده'),
    ],
  },
  {
    id: 'risk',
    path: '/risk',
    title: 'ریسک و بازرسی',
    subtitle: 'ثبت ریسک، کنترل و بازرسی داخلی',
    description: 'ریسک‌های عملیاتی و مالی، ماتریس اثر/احتمال، برنامهٔ کاهش و بازرسی داخلی.',
    collection: 'gg_risk_v1',
    icon: ShieldAlert,
    accent: 'red',
    statusKey: 'status',
    statusOptions: [
      { value: 'open', label: 'باز', tone: 'blue', open: true },
      { value: 'mitigating', label: 'در حال کاهش', tone: 'orange', open: true },
      { value: 'accepted', label: 'پذیرفته‌شده', tone: 'slate' },
      { value: 'closed', label: 'بسته', tone: 'emerald' },
    ],
    columns: [
      { key: 'code', label: 'کد' },
      { key: 'title', label: 'عنوان ریسک' },
      { key: 'category', label: 'دسته' },
      { key: 'owner', label: 'مالک ریسک' },
      { key: 'level', label: 'سطح' },
      { key: 'status', label: 'وضعیت', type: 'status' },
    ],
    fields: [
      { key: 'title', label: 'عنوان ریسک', required: true },
      { key: 'category', label: 'دسته', type: 'select', options: ['عملیاتی', 'مالی', 'تأمین', 'ایمنی', 'فناوری اطلاعات'] },
      { key: 'owner', label: 'مالک ریسک' },
      { key: 'level', label: 'سطح', type: 'select', options: ['کم', 'متوسط', 'بالا', 'بحرانی'] },
    ],
    steps: ['شناسایی', 'تحلیل اثر و احتمال', 'تعیین اقدام کاهنده', 'پایش', 'بستن یا انتقال'],
    implExtra: [pending('ثبت بازرسی میدانی', 'چک‌لیست بازرسی داخلی اجرا نمی‌شود')],
  },
  {
    id: 'knowledge',
    path: '/knowledge',
    title: 'مدیریت دانش سازمانی',
    subtitle: 'دستورالعمل، فرم و تجربهٔ سازمانی',
    description: 'پایگاه دانش واحدها با نسخه‌بندی، بازبینی دوره‌ای و دسترسی مبتنی بر نقش.',
    collection: 'gg_knowledge_v1',
    icon: BookOpen,
    accent: 'brand',
    statusKey: 'status',
    statusOptions: [
      { value: 'published', label: 'منتشرشده', tone: 'emerald' },
      { value: 'review', label: 'در بازبینی', tone: 'blue', open: true },
      { value: 'draft', label: 'پیش‌نویس', tone: 'slate', open: true },
      { value: 'archived', label: 'بایگانی', tone: 'slate' },
    ],
    columns: [
      { key: 'title', label: 'عنوان' },
      { key: 'type', label: 'نوع' },
      { key: 'unit', label: 'واحد' },
      { key: 'owner', label: 'نگه‌دارنده' },
      { key: 'updatedAt', label: 'آخرین بازبینی', type: 'date' },
      { key: 'status', label: 'وضعیت', type: 'status' },
    ],
    fields: [
      { key: 'title', label: 'عنوان مدرک', required: true },
      { key: 'type', label: 'نوع', type: 'select', options: ['دستورالعمل', 'فرم', 'تجربه', 'سیاست'] },
      { key: 'unit', label: 'واحد' },
      { key: 'owner', label: 'نگه‌دارنده' },
      { key: 'updatedAt', label: 'تاریخ بازبینی', type: 'date' },
    ],
    steps: ['ثبت پیش‌نویس', 'بازبینی کارشناسی', 'تأیید مدیر', 'انتشار', 'بازبینی دوره‌ای'],
    related: [{ to: '/documents', label: 'اسناد و بایگانی', note: 'فایل خود سند در بایگانی موجود نگه‌داری می‌شود' }],
    implExtra: [pending('جست‌وجوی معنایی', 'جست‌وجوی متنی ساده است؛ جست‌وجوی برداری با AI وصل نیست')],
  },
  {
    id: 'licenses',
    path: '/licenses',
    title: 'مجوزها و گواهی‌ها',
    subtitle: 'پروانه، گواهی و تاریخ انقضا',
    description: 'ثبت مجوزهای قانونی، اصالت و پیگیری تمدید با هشدار پیش از انقضا.',
    collection: 'gg_licenses_v1',
    icon: BadgeCheck,
    accent: 'gold',
    statusKey: 'status',
    statusOptions: [
      { value: 'valid', label: 'معتبر', tone: 'emerald' },
      { value: 'expiring', label: 'نزدیک انقضا', tone: 'orange', alert: true },
      { value: 'expired', label: 'منقضی', tone: 'red', alert: true },
      { value: 'renewing', label: 'در حال تمدید', tone: 'blue', open: true },
    ],
    columns: [
      { key: 'title', label: 'مجوز' },
      { key: 'authority', label: 'مرجع صدور' },
      { key: 'holder', label: 'دارنده' },
      { key: 'issued', label: 'تاریخ صدور', type: 'date' },
      { key: 'expires', label: 'انقضا', type: 'date' },
      { key: 'status', label: 'وضعیت', type: 'status' },
    ],
    fields: [
      { key: 'title', label: 'عنوان مجوز', required: true },
      { key: 'authority', label: 'مرجع صدور' },
      { key: 'holder', label: 'دارنده' },
      { key: 'issued', label: 'تاریخ صدور', type: 'date' },
      { key: 'expires', label: 'تاریخ انقضا', type: 'date' },
    ],
    steps: ['ثبت مجوز', 'بارگذاری تصویر مجوز', 'هشدار ۶۰ روز پیش از انقضا', 'پیگیری تمدید', 'به‌روزرسانی'],
    implExtra: [pending('اعلان پوش', 'هشدار انقضا فعلاً در فهرست اعلان‌های سامانه است، نه Push مرورگر')],
  },
  {
    id: 'visitors',
    path: '/visitors',
    title: 'مدیریت بازدیدکنندگان',
    subtitle: 'پذیرش، میزبان و ورود و خروج',
    description: 'ثبت پیش از حضور، صدور مجوز ورود و پیگیری خروج از مجموعه.',
    collection: 'gg_visitors_v1',
    icon: UserCheck,
    accent: 'emerald',
    statusKey: 'status',
    statusOptions: [
      { value: 'expected', label: 'در انتظار', tone: 'blue', open: true },
      { value: 'inside', label: 'داخل مجموعه', tone: 'emerald', open: true },
      { value: 'left', label: 'خارج شده', tone: 'slate' },
      { value: 'denied', label: 'رد ورود', tone: 'red' },
    ],
    columns: [
      { key: 'name', label: 'بازدیدکننده' },
      { key: 'company', label: 'شرکت' },
      { key: 'host', label: 'میزبان' },
      { key: 'purpose', label: 'هدف' },
      { key: 'date', label: 'تاریخ', type: 'date' },
      { key: 'entry', label: 'ورود' },
      { key: 'status', label: 'وضعیت', type: 'status' },
    ],
    fields: [
      { key: 'name', label: 'نام بازدیدکننده', required: true },
      { key: 'company', label: 'شرکت' },
      { key: 'host', label: 'میزبان' },
      { key: 'purpose', label: 'هدف بازدید' },
      { key: 'date', label: 'تاریخ', type: 'date' },
      { key: 'entry', label: 'ساعت ورود', placeholder: '۰۹:۳۰' },
    ],
    steps: ['ثبت درخواست بازدید', 'تأیید میزبان', 'ثبت در نگهبانی', 'صدور کارت موقت', 'ثبت خروج'],
    implExtra: [pending('کارت و QR', 'صدور کارت و اسکن QR پیاده‌سازی نشده است')],
  },
  {
    id: 'bcm',
    path: '/bcm',
    title: 'مدیریت بحران و تداوم کسب‌وکار',
    subtitle: 'طرح تداوم، RTO و تمرین',
    description: 'طرح‌های تداوم کسب‌وکار، تیم بحران، نقطهٔ بازیابی و ثبت تمرین‌ها.',
    collection: 'gg_bcm_v1',
    icon: Siren,
    accent: 'red',
    statusKey: 'status',
    statusOptions: [
      { value: 'approved', label: 'تصویب‌شده', tone: 'emerald' },
      { value: 'draft', label: 'پیش‌نویس', tone: 'slate', open: true },
      { value: 'tested', label: 'تمرین‌شده', tone: 'blue' },
      { value: 'overdue', label: 'بازبینی معوق', tone: 'orange', alert: true },
    ],
    columns: [
      { key: 'plan', label: 'طرح' },
      { key: 'scope', label: 'دامنه' },
      { key: 'owner', label: 'مسئول' },
      { key: 'rto', label: 'RTO' },
      { key: 'lastTest', label: 'آخرین تمرین', type: 'date' },
      { key: 'status', label: 'وضعیت', type: 'status' },
    ],
    fields: [
      { key: 'plan', label: 'عنوان طرح', required: true },
      { key: 'scope', label: 'دامنه' },
      { key: 'owner', label: 'مسئول' },
      { key: 'rto', label: 'RTO (زمان بازیابی)', placeholder: '۴ ساعت' },
      { key: 'lastTest', label: 'تاریخ آخرین تمرین', type: 'date' },
    ],
    steps: ['تحلیل اثر کسب‌وکار', 'تدوین طرح', 'تصویب تیم بحران', 'تمرین دوره‌ای', 'به‌روزرسانی'],
    implExtra: [pending('اتاق بحران', 'سناریوهای اجرایی و تماس اضطراری خودکار پیاده‌سازی نشده است')],
  },
  {
    id: 'feedback',
    path: '/feedback',
    title: 'شکایات و پیشنهادات',
    subtitle: 'ثبت، پیگیری و پاسخ',
    description: 'ثبت شکایت مشتری و پیشنهاد کارکنان با تعیین مسئول و مهلت پاسخ.',
    collection: 'gg_feedback_v1',
    icon: MessageSquare,
    accent: 'orange',
    statusKey: 'status',
    statusOptions: [
      { value: 'new', label: 'جدید', tone: 'blue', open: true },
      { value: 'in-progress', label: 'در حال بررسی', tone: 'orange', open: true },
      { value: 'resolved', label: 'پاسخ داده شد', tone: 'emerald' },
      { value: 'rejected', label: 'رد شد', tone: 'red' },
    ],
    columns: [
      { key: 'code', label: 'کد' },
      { key: 'type', label: 'نوع' },
      { key: 'subject', label: 'موضوع' },
      { key: 'channel', label: 'کانال' },
      { key: 'owner', label: 'مسئول' },
      { key: 'date', label: 'تاریخ', type: 'date' },
      { key: 'status', label: 'وضعیت', type: 'status' },
    ],
    fields: [
      { key: 'type', label: 'نوع', type: 'select', options: ['شکایت', 'پیشنهاد', 'تقدیر'] },
      { key: 'subject', label: 'موضوع', required: true },
      { key: 'channel', label: 'کانال', type: 'select', options: ['تلفن', 'سامانه', 'حضوری', 'نامه'] },
      { key: 'owner', label: 'مسئول پیگیری' },
      { key: 'date', label: 'تاریخ ثبت', type: 'date' },
    ],
    steps: ['دریافت و ثبت', 'دسته‌بندی', 'ارجاع به واحد', 'پاسخ و اقدام', 'اطلاع به مشتری و بستن'],
  },
  {
    id: 'esign',
    path: '/esign',
    title: 'امضای الکترونیکی مستندات',
    subtitle: 'درخواست امضا، ترتیب امضاکنندگان و تأیید',
    description: 'ثبت درخواست امضای سند با ترتیب تأیید؛ امضای واقعی همان مسیر موجود «تأیید با کد امضا» است.',
    collection: 'gg_esign_v1',
    icon: PenLine,
    accent: 'purple',
    statusKey: 'status',
    statusOptions: [
      { value: 'pending', label: 'منتظر امضا', tone: 'blue', open: true },
      { value: 'signed', label: 'امضا شد', tone: 'emerald' },
      { value: 'rejected', label: 'رد شد', tone: 'red' },
      { value: 'expired', label: 'منقضی', tone: 'red', alert: true },
    ],
    columns: [
      { key: 'doc', label: 'سند' },
      { key: 'requester', label: 'درخواست‌کننده' },
      { key: 'signers', label: 'امضاکنندگان' },
      { key: 'created', label: 'تاریخ درخواست', type: 'date' },
      { key: 'deadline', label: 'مهلت', type: 'date' },
      { key: 'status', label: 'وضعیت', type: 'status' },
    ],
    fields: [
      { key: 'doc', label: 'عنوان سند', required: true },
      { key: 'requester', label: 'درخواست‌کننده' },
      { key: 'signers', label: 'امضاکنندگان (با کاما)', placeholder: 'مدیر مالی، مدیرعامل' },
      { key: 'deadline', label: 'مهلت امضا', type: 'date' },
    ],
    steps: ['ثبت درخواست', 'تعیین ترتیب امضا', 'ارسال به امضاکننده', 'ثبت امضا/رد', 'بایگانی سند امضاشده'],
    related: [{ to: '/cartable', label: 'کارتابل من', note: 'کارهای امضا در کارتابل موجود دیده می‌شوند' }],
    implExtra: [
      partial('امضای رمزنگاری', 'کد و اثر انگشت امضا در سامانه موجود ثبت می‌شود؛ گواهی دیجیتال صادر نمی‌شود'),
    ],
  },
];

const seeds: Record<string, EnterpriseRecord[]> = {
  maintenance: [
    { id: 'wo-1', code: 'WO-1404-018', asset: 'اکسترودر خط ۲', type: 'پیشگیرانه', factory: 'خوراک دام طلایی', due: '1404/09/12', owner: 'حسین کریمی', cost: 48000000, status: 'planned' },
    { id: 'wo-2', code: 'WO-1404-019', asset: 'دیگ بخار', type: 'اضطراری', factory: 'لبنی بامزه', due: '1404/09/08', owner: 'رضا نوری', cost: 156000000, status: 'running' },
    { id: 'wo-3', code: 'WO-1404-016', asset: 'آسیاب چکشی', type: 'اصلاحی', factory: 'خوراک دام بامزه', due: '1404/09/05', owner: 'مریم احمدی', cost: 62000000, status: 'overdue' },
    { id: 'wo-4', code: 'WO-1404-014', asset: 'پاستوریزاتور', type: 'پیشگیرانه', factory: 'لبنی بامزه', due: '1404/08/28', owner: 'زهرا کاظمی', cost: 91000000, status: 'done' },
    { id: 'wo-5', code: 'WO-1404-020', asset: 'لیفتراک انبار مرکزی', type: 'اصلاحی', factory: 'هلدینگ مرکزی', due: '1404/09/18', owner: 'امیر حسینی', cost: 24000000, status: 'planned' },
    { id: 'wo-6', code: 'WO-1404-021', asset: 'کمپرسور هوا', type: 'پیشگیرانه', factory: 'خوراک دام طلایی', due: '1404/09/25', owner: 'حسین کریمی', cost: 18000000, status: 'planned' },
  ],
  suppliers: [
    { id: 'sp-1', name: 'شرکت تأمین مواد غذایی پارس', category: 'ذرت و سویا', factory: 'خوراک دام طلایی', rating: 88, lastOrder: '1404/08/21', balance: 4200000000, status: 'active' },
    { id: 'sp-2', name: 'بسته‌بندی زرین', category: 'کیسه و بسته‌بندی', factory: 'خوراک دام بامزه', rating: 74, lastOrder: '1404/09/02', balance: 860000000, status: 'evaluating' },
    { id: 'sp-3', name: 'پارت‌صنعت البرز', category: 'قطعات یدکی', factory: 'لبنی بامزه', rating: 91, lastOrder: '1404/09/10', balance: 530000000, status: 'active' },
    { id: 'sp-4', name: 'پخش لبنیات سپید', category: 'حمل و توزیع', factory: 'لبنی بامزه', rating: 62, lastOrder: '1404/07/30', balance: 290000000, status: 'suspended' },
    { id: 'sp-5', name: 'دام‌پروری مهر', category: 'مواد اولیه دامی', factory: 'دامپروری', rating: 79, lastOrder: '1404/08/14', balance: 1120000000, status: 'active' },
  ],
  warehouse: [
    { id: 'wh-1', sku: 'RM-1042', item: 'ذرت دانه‌ای', warehouse: 'انبار طلایی', qty: 1240, min: 400, value: 18600000000, status: 'ok' },
    { id: 'wh-2', sku: 'RM-1077', item: 'کنجاله سویا', warehouse: 'انبار بامزه', qty: 180, min: 250, value: 6900000000, status: 'low' },
    { id: 'wh-3', sku: 'PK-2201', item: 'کیسه ۵۰ کیلویی', warehouse: 'انبار مرکزی', qty: 90, min: 500, value: 320000000, status: 'critical' },
    { id: 'wh-4', sku: 'RM-1110', item: 'پودر شیر خشک', warehouse: 'انبار لبنی', qty: 760, min: 200, value: 22800000000, status: 'ok' },
    { id: 'wh-5', sku: 'SP-3004', item: 'روغن موتور صنعتی', warehouse: 'انبار مرکزی', qty: 140, min: 60, value: 210000000, status: 'ok' },
    { id: 'wh-6', sku: 'RM-1090', item: 'مکمل ویتامینه', warehouse: 'انبار طلایی', qty: 0, min: 80, value: 0, status: 'transit' },
  ],
  fleet: [
    { id: 'fl-1', plate: '۷۸ ع ۴۵۲ ایران ۱۱', vehicle: 'کامیون کمپرسی', driver: 'مهدی صادقی', km: 184000, service: '1404/10/02', cost: 64000000, status: 'active' },
    { id: 'fl-2', plate: '۲۱ ب ۹۱۸ ایران ۲۲', vehicle: 'وانت نیسان', driver: 'سعید رحیمی', km: 96000, service: '1404/11/15', cost: 18000000, status: 'idle' },
    { id: 'fl-3', plate: '۴۴ ج ۱۰۷ ایران ۱۱', vehicle: 'لیفتراک', driver: 'بدون راننده', km: 0, service: '1404/09/14', cost: 9000000, status: 'maintenance' },
    { id: 'fl-4', plate: '۱۱ د ۳۳۰ ایران ۴۲', vehicle: 'تانکر شیر', driver: 'علی مرادی', km: 243000, service: '1404/09/09', cost: 121000000, status: 'grounded' },
    { id: 'fl-5', plate: '۷۲ ه ۵۵۱ ایران ۱۱', vehicle: 'سواری', driver: 'فاطمه محمدی', km: 62000, service: '1404/12/01', cost: 12000000, status: 'active' },
  ],
  performance: [
    { id: 'pf-1', employee: 'فاطمه محمدی', position: 'مدیر اداری', factory: 'خوراک دام طلایی', period: 'پاییز ۱۴۰۴', score: 94, status: 'excellent' },
    { id: 'pf-2', employee: 'حسین کریمی', position: 'مدیر کارخانه', factory: 'خوراک دام طلایی', period: 'پاییز ۱۴۰۴', score: 87, status: 'good' },
    { id: 'pf-3', employee: 'مریم احمدی', position: 'کارشناس منابع انسانی', factory: 'خوراک دام بامزه', period: 'پاییز ۱۴۰۴', score: 71, status: 'improve' },
    { id: 'pf-4', employee: 'رضا نوری', position: 'مدیر فناوری اطلاعات', factory: 'لبنی بامزه', period: 'پاییز ۱۴۰۴', score: 90, status: 'good' },
    { id: 'pf-5', employee: 'زهرا کاظمی', position: 'مدیر کنترل کیفیت', factory: 'لبنی بامزه', period: 'پاییز ۱۴۰۴', score: 0, status: 'pending' },
    { id: 'pf-6', employee: 'امیر حسینی', position: 'مدیر مالی', factory: 'خوراک دام بامزه', period: 'پاییز ۱۴۰۴', score: 83, status: 'good' },
  ],
  crm: [
    { id: 'cr-1', customer: 'دامداری نمونه البرز', segment: 'دامداری', city: 'کرج', owner: 'سارا جعفری', value: 2400000000, stage: 'won' },
    { id: 'cr-2', customer: 'مرغداری سپید دشت', segment: 'مرغداری', city: 'اصفهان', owner: 'سارا جعفری', value: 980000000, stage: 'negotiation' },
    { id: 'cr-3', customer: 'فروشگاه زنجیره‌ای لبنی', segment: 'خرده‌فروشی', city: 'تهران', owner: 'امیر حسینی', value: 1350000000, stage: 'lead' },
    { id: 'cr-4', customer: 'صنایع شیر آوین', segment: 'صنایع لبنی', city: 'تبریز', owner: 'مریم احمدی', value: 3100000000, stage: 'won' },
    { id: 'cr-5', customer: 'اتحادیه دامداران', segment: 'دامداری', city: 'قم', owner: 'سارا جعفری', value: 420000000, stage: 'lost' },
  ],
  servicedesk: [
    { id: 'sd-1', ticket: 'IT-1404-221', service: 'پشتیبانی نرم‌افزار', requester: 'دبیرخانه', priority: 'بالا', sla: '۴ ساعت کاری', owner: 'رضا نوری', status: 'working' },
    { id: 'sd-2', ticket: 'IT-1404-222', service: 'دسترسی و حساب', requester: 'منابع انسانی', priority: 'متوسط', sla: '۱ روز کاری', owner: 'رضا نوری', status: 'open' },
    { id: 'sd-3', ticket: 'IT-1404-219', service: 'شبکه', requester: 'انبار مرکزی', priority: 'فوری', sla: '۲ ساعت کاری', owner: 'حسین کریمی', status: 'breached' },
    { id: 'sd-4', ticket: 'IT-1404-217', service: 'سخت‌افزار', requester: 'مدیریت مرکزی', priority: 'متوسط', sla: '۸ ساعت کاری', owner: 'رضا نوری', status: 'resolved' },
    { id: 'sd-5', ticket: 'IT-1404-223', service: 'تغییر سامانه', requester: 'مالی', priority: 'کم', sla: 'کمیته تغییر', owner: 'زهرا کاظمی', status: 'waiting' },
  ],
  hse: [
    { id: 'hs-1', code: 'HSE-1404-051', type: 'شبه‌حادثه', location: 'خط ۲ خوراک طلایی', date: '1404/09/06', severity: 'کم', status: 'closed' },
    { id: 'hs-2', code: 'HSE-1404-052', type: 'حادثه', location: 'بارانداز لبنی', date: '1404/09/09', severity: 'شدید', status: 'critical' },
    { id: 'hs-3', code: 'HSE-1404-053', type: 'بازرسی', location: 'انبار مرکزی', date: '1404/09/11', severity: 'متوسط', status: 'investigating' },
    { id: 'hs-4', code: 'HSE-1404-054', type: 'آموزش', location: 'سالن اجتماعات', date: '1404/09/20', severity: 'کم', status: 'reported' },
    { id: 'hs-5', code: 'HSE-1404-048', type: 'بازرسی', location: 'دیگ بخار لبنی', date: '1404/08/29', severity: 'متوسط', status: 'closed' },
  ],
  projects: [
    { id: 'pj-1', code: 'PRJ-104', project: 'توسعه سیلوی مواد اولیه', contractor: 'عمران البرز', progress: 62, budget: 48000000000, deadline: '1405/03/20', status: 'active' },
    { id: 'pj-2', code: 'PRJ-107', project: 'نصب خط بسته‌بندی جدید', contractor: 'ماشین‌سازی پارس', progress: 18, budget: 76000000000, deadline: '1405/06/31', status: 'delayed' },
    { id: 'pj-3', code: 'PRJ-101', project: 'سردخانه لبنی', contractor: 'تأسیسات سرما', progress: 100, budget: 22000000000, deadline: '1404/07/15', status: 'done' },
    { id: 'pj-4', code: 'PRJ-109', project: 'سامانه پایش مصرف انرژی', contractor: 'انرژی‌سنج', progress: 5, budget: 9000000000, deadline: '1405/02/01', status: 'planning' },
    { id: 'pj-5', code: 'PRJ-096', project: 'آبیاری قطره‌ای مزارع', contractor: 'کشاورزی نوین', progress: 44, budget: 15000000000, deadline: '1404/12/10', status: 'active' },
  ],
  budget: [
    { id: 'bg-1', code: 'B-1404-01', title: 'مواد اولیه تولید', factory: 'خوراک دام طلایی', allocated: 920000000000, spent: 845000000000, status: 'warning' },
    { id: 'bg-2', code: 'B-1404-02', title: 'حقوق و دستمزد', factory: 'هلدینگ مرکزی', allocated: 410000000000, spent: 372000000000, status: 'on-track' },
    { id: 'bg-3', code: 'B-1404-03', title: 'نگهداری و تعمیرات', factory: 'لبنی بامزه', allocated: 68000000000, spent: 79000000000, status: 'over' },
    { id: 'bg-4', code: 'B-1404-04', title: 'حمل و توزیع', factory: 'خوراک دام بامزه', allocated: 120000000000, spent: 98000000000, status: 'on-track' },
    { id: 'bg-5', code: 'B-1405-01', title: 'بودجهٔ توسعهٔ ۱۴۰۵', factory: 'هلدینگ مرکزی', allocated: 0, spent: 0, status: 'draft' },
  ],
  risk: [
    { id: 'rk-1', code: 'R-011', title: 'نوسان نرخ ارز در تأمین قطعات', category: 'تأمین', owner: 'امیر حسینی', level: 'بالا', status: 'mitigating' },
    { id: 'rk-2', code: 'R-014', title: 'توقف ناگهانی دیگ بخار', category: 'عملیاتی', owner: 'حسین کریمی', level: 'بحرانی', status: 'open' },
    { id: 'rk-3', code: 'R-018', title: 'افشای اطلاعات پرسنلی', category: 'فناوری اطلاعات', owner: 'رضا نوری', level: 'بالا', status: 'mitigating' },
    { id: 'rk-4', code: 'R-007', title: 'تأخیر در وصول مطالبات', category: 'مالی', owner: 'امیر حسینی', level: 'متوسط', status: 'accepted' },
    { id: 'rk-5', code: 'R-021', title: 'عدم تمدید پروانهٔ بهره‌برداری', category: 'عملیاتی', owner: 'فاطمه محمدی', level: 'بحرانی', status: 'closed' },
  ],
  knowledge: [
    { id: 'kn-1', title: 'دستورالعمل راه‌اندازی اکسترودر', type: 'دستورالعمل', unit: 'تولید', owner: 'حسین کریمی', updatedAt: '1404/07/12', status: 'published' },
    { id: 'kn-2', title: 'فرم درخواست مرخصی', type: 'فرم', unit: 'منابع انسانی', owner: 'فاطمه محمدی', updatedAt: '1404/06/03', status: 'published' },
    { id: 'kn-3', title: 'تجربهٔ کاهش ضایعات خط بسته‌بندی', type: 'تجربه', unit: 'بهبود بهره‌وری', owner: 'زهرا کاظمی', updatedAt: '1404/08/25', status: 'review' },
    { id: 'kn-4', title: 'سیاست حفاظت از داده‌های مشتری', type: 'سیاست', unit: 'فناوری اطلاعات', owner: 'رضا نوری', updatedAt: '1404/09/01', status: 'draft' },
    { id: 'kn-5', title: 'چک‌لیست بازرسی ایمنی انبار', type: 'فرم', unit: 'HSE', owner: 'مهدی صادقی', updatedAt: '1404/05/18', status: 'archived' },
  ],
  licenses: [
    { id: 'lc-1', title: 'پروانهٔ بهره‌برداری کارخانه طلایی', authority: 'وزارت صمت', holder: 'خوراک دام طلایی', issued: '1401/04/10', expires: '1405/04/10', status: 'valid' },
    { id: 'lc-2', title: 'گواهیISO 22000', authority: 'شرکت بازرسی', holder: 'لبنی بامزه', issued: '1403/02/20', expires: '1405/02/20', status: 'expiring' },
    { id: 'lc-3', title: 'مجوز بهداشت لبنی', authority: 'دانشکدهٔ دامپزشکی', holder: 'لبنی بامزه', issued: '1402/08/01', expires: '1404/08/01', status: 'expired' },
    { id: 'lc-4', title: 'پروانهٔ محیط زیست', authority: 'سازمان محیط زیست', holder: 'خوراک دام بامزه', issued: '1403/09/15', expires: '1406/09/15', status: 'valid' },
    { id: 'lc-5', title: 'مجوز بهره‌برداری چاه کشاورزی', authority: 'امور آب منطقه‌ای', holder: 'کشاورزی', issued: '1403/12/01', expires: '1405/03/01', status: 'renewing' },
  ],
  visitors: [
    { id: 'vs-1', name: 'مهندس رستمی', company: 'پارت‌صنعت البرز', host: 'حسین کریمی', purpose: 'بازدید فنی', date: '1404/09/12', entry: '۰۹:۳۰', status: 'inside' },
    { id: 'vs-2', name: 'خانم نیک‌پور', company: 'بازرسی ISO', host: 'زهرا کاظمی', purpose: 'ممیزی', date: '1404/09/12', entry: '۱۰:۱۵', status: 'expected' },
    { id: 'vs-3', name: 'آقای بهرامی', company: 'حمل‌ونقل سریع', host: 'انبار مرکزی', purpose: 'تخلیهٔ بار', date: '1404/09/11', entry: '۱۳:۴۰', status: 'left' },
    { id: 'vs-4', name: 'آقای کاظمی', company: 'متفرقه', host: '—', purpose: 'مراجعهٔ شخصی', date: '1404/09/10', entry: '—', status: 'denied' },
    { id: 'vs-5', name: 'تیم فروش آوین', company: 'صنایع شیر آوین', host: 'امیر حسینی', purpose: 'جلسهٔ تجاری', date: '1404/09/13', entry: '۱۱:۰۰', status: 'expected' },
  ],
  bcm: [
    { id: 'bc-1', plan: 'تداوم تولید خوراک دام', scope: 'کارخانه طلایی', owner: 'حسین کریمی', rto: '۸ ساعت', lastTest: '1404/06/15', status: 'approved' },
    { id: 'bc-2', plan: 'بازیابی سامانهٔ اتوماسیون', scope: 'هلدینگ', owner: 'رضا نوری', rto: '۴ ساعت', lastTest: '1404/08/02', status: 'tested' },
    { id: 'bc-3', plan: 'قطعی برق و ژنراتور', scope: 'لبنی بامزه', owner: 'مهدی صادقی', rto: '۲ ساعت', lastTest: '1403/11/20', status: 'overdue' },
    { id: 'bc-4', plan: 'بحران آلودگی محصول', scope: 'همهٔ کارخانه‌ها', owner: 'زهرا کاظمی', rto: '۲۴ ساعت', lastTest: '—', status: 'draft' },
    { id: 'bc-5', plan: 'امنیت سایبری', scope: 'هلدینگ', owner: 'رضا نوری', rto: '۶ ساعت', lastTest: '1404/07/10', status: 'approved' },
  ],
  feedback: [
    { id: 'fb-1', code: 'CMP-1404-031', type: 'شکایت', subject: 'تأخیر در تحویل سفارش خوراک', channel: 'تلفن', owner: 'سارا جعفری', date: '1404/09/08', status: 'in-progress' },
    { id: 'fb-2', code: 'CMP-1404-032', type: 'شکایت', subject: 'کیفیت نامناسب یک محموله', channel: 'سامانه', owner: 'زهرا کاظمی', date: '1404/09/10', status: 'new' },
    { id: 'fb-3', code: 'SUG-1404-014', type: 'پیشنهاد', subject: 'کاهش مصرف آب در شست‌وشو', channel: 'سامانه', owner: 'مهدی صادقی', date: '1404/09/04', status: 'resolved' },
    { id: 'fb-4', code: 'SUG-1404-015', type: 'پیشنهاد', subject: 'چیدمان جدید انبار مرکزی', channel: 'حضوری', owner: 'حسین کریمی', date: '1404/09/09', status: 'in-progress' },
    { id: 'fb-5', code: 'THX-1404-003', type: 'تقدیر', subject: 'قدردانی از پشتیبانی فنی', channel: 'نامه', owner: 'رضا نوری', date: '1404/08/27', status: 'resolved' },
  ],
  esign: [
    { id: 'es-1', doc: 'قرارداد تأمین ذرت — پارس', requester: 'بازرگانی', signers: 'مدیر مالی، مدیرعامل', created: '1404/09/09', deadline: '1404/09/14', status: 'pending' },
    { id: 'es-2', doc: 'صورت‌وضعیت پروژهٔ سیلو', requester: 'فنی و مهندسی', signers: 'مدیر پروژه، مدیرعامل', created: '1404/09/07', deadline: '1404/09/12', status: 'signed' },
    { id: 'es-3', doc: 'ابلاغ بودجهٔ ۱۴۰۵', requester: 'مالی', signers: 'مدیرعامل', created: '1404/09/11', deadline: '1404/09/20', status: 'pending' },
    { id: 'es-4', doc: 'درخواست استخدام کارشناس HSE', requester: 'منابع انسانی', signers: 'مدیر اداری، مدیرعامل', created: '1404/08/30', deadline: '1404/09/05', status: 'rejected' },
    { id: 'es-5', doc: 'مجوز پرداخت اضافه‌کاری', requester: 'مالی', signers: 'مدیر مالی', created: '1404/08/18', deadline: '1404/08/25', status: 'expired' },
  ],
};

for (const module of enterpriseModules) {
  module.seed = seeds[module.id] ?? [];
}

export const enterpriseModuleById = (id: string) => enterpriseModules.find((module) => module.id === id);
