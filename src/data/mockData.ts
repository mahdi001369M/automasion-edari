import type {
  Factory, Employee, Letter, Meeting, Task, Contract, PurchaseRequest,
  Asset, SupportTicket, Document, Notification, LeaveRequest, MissionRequest
} from '../types';

export const factories: Factory[] = [
  { id: 'golden', name: 'کارخانه خوراک دام طلایی', nameEn: 'Golden Livestock Feed Factory', color: '#d97706', logo: 'G', employees: 248 },
  { id: 'bamze', name: 'کارخانه خوراک دام بامزه', nameEn: 'Bamze Livestock Feed Factory', color: '#10b981', logo: 'B', employees: 186 },
  { id: 'dairy', name: 'کارخانه فرآورده‌های لبنی بامزه', nameEn: 'Bamze Dairy Products Factory', color: '#3b82f6', logo: 'D', employees: 312 },
];

export const currentUser = {
  id: 'u1',
  name: 'علی رضایی',
  email: 'ali.rezaei@goldengroup.ir',
  role: 'مدیرعامل گروه',
  factoryId: 'group' as const,
  department: 'مدیریت مرکزی',
  avatar: 'AR',
};

export const employees: Employee[] = [
  { id: 'e1', personnelCode: '1001', name: 'علی رضایی', phone: '021-88001234', position: 'مدیرعامل گروه', department: 'مدیریت مرکزی', factoryId: 'golden', manager: '-', hireDate: '1395/03/12', contractType: 'قرارداد دائم', status: 'active', avatar: 'AR' },
  { id: 'e2', personnelCode: '1002', name: 'فاطمه محمدی', phone: '021-88001235', position: 'مدیر اداری', department: 'اداری', factoryId: 'golden', manager: 'علی رضایی', hireDate: '1396/07/20', contractType: 'قرارداد دائم', status: 'active', avatar: 'FM' },
  { id: 'e3', personnelCode: '1003', name: 'حسین کریمی', phone: '021-88001236', position: 'مدیر کارخانه', department: 'تولید', factoryId: 'golden', manager: 'علی رضایی', hireDate: '1397/01/15', contractType: 'قرارداد دائم', status: 'active', avatar: 'HK' },
  { id: 'e4', personnelCode: '1004', name: 'مریم احمدی', phone: '021-88001237', position: 'کارشناس منابع انسانی', department: 'منابع انسانی', factoryId: 'bamze', manager: 'فاطمه محمدی', hireDate: '1398/04/10', contractType: 'قرارداد مدت‌دار', status: 'active', avatar: 'MA' },
  { id: 'e5', personnelCode: '1005', name: 'رضا نوری', phone: '021-88001238', position: 'مدیر فناوری اطلاعات', department: 'IT', factoryId: 'dairy', manager: 'علی رضایی', hireDate: '1399/02/05', contractType: 'قرارداد دائم', status: 'active', avatar: 'RN' },
  { id: 'e6', personnelCode: '1006', name: 'سارا جعفری', phone: '021-88001239', position: 'کارشناس دبیرخانه', department: 'دبیرخانه', factoryId: 'golden', manager: 'فاطمه محمدی', hireDate: '1400/06/18', contractType: 'قرارداد مدت‌دار', status: 'active', avatar: 'SJ' },
  { id: 'e7', personnelCode: '1007', name: 'امیر حسینی', phone: '021-88001240', position: 'مدیر مالی', department: 'مالی', factoryId: 'bamze', manager: 'علی رضایی', hireDate: '1398/09/22', contractType: 'قرارداد دائم', status: 'active', avatar: 'AH' },
  { id: 'e8', personnelCode: '1008', name: 'زهرا کاظمی', phone: '021-88001241', position: 'مدیر کنترل کیفیت', department: 'کنترل کیفیت', factoryId: 'dairy', manager: 'علی رضایی', hireDate: '1401/03/01', contractType: 'قرارداد دائم', status: 'on-leave', avatar: 'ZK' },
];

export const letters: Letter[] = [
  { id: 'l1', number: '۱۴۰۳/۰۰۱', date: '1403/08/15', subject: 'درخواست تمدید قرارداد تأمین مواد اولیه', sender: 'شرکت تأمین مواد غذایی پارس', recipient: 'مدیریت مرکزی', cc: ['مدیر کارخانه طلایی'], factoryId: 'golden', department: 'بازرگانی', type: 'incoming', priority: 'high', confidentiality: 'internal', status: 'pending', description: 'درخواست تمدید قرارداد تأمین ذرت و سویا برای سه ماه آینده', attachments: 3, assignee: 'فاطمه محمدی', deadline: '1403/08/20', createdAt: '1403/08/15' },
  { id: 'l2', number: '۱۴۰۳/۰۰۲', date: '1403/08/14', subject: 'گزارش عملکرد ماهانه واحد تولید', sender: 'مدیر تولید', recipient: 'مدیرعامل گروه', cc: [], factoryId: 'bamze', department: 'تولید', type: 'internal', priority: 'medium', confidentiality: 'internal', status: 'approved', description: 'گزارش عملکرد ماه مهر ۱۴۰۳ شامل تولید، ضایعات و بهره‌وری', attachments: 2, assignee: 'علی رضایی', deadline: '1403/08/16', createdAt: '1403/08/14' },
  { id: 'l3', number: '۱۴۰۳/۰۰۳', date: '1403/08/13', subject: 'نامه محرمانه - ارزیابی عملکرد مدیران', sender: 'مدیر منابع انسانی', recipient: 'مدیرعامل گروه', cc: [], factoryId: 'group' as any, department: 'منابع انسانی', type: 'confidential', priority: 'high', confidentiality: 'secret', status: 'in-review', description: 'گزارش ارزیابی عملکرد مدیران سه کارخانه', attachments: 1, assignee: 'علی رضایی', deadline: '1403/08/18', createdAt: '1403/08/13' },
  { id: 'l4', number: '۱۴۰۳/۰۰۴', date: '1403/08/12', subject: 'بخشنامه - تغییر ساعات کاری', sender: 'مدیر اداری', recipient: 'تمام کارکنان', cc: [], factoryId: 'golden', department: 'اداری', type: 'circular', priority: 'medium', confidentiality: 'public', status: 'approved', description: 'بخشنامه تغییر ساعات کاری از ابتدای آذر ماه', attachments: 1, assignee: 'سارا جعفری', deadline: '1403/08/15', createdAt: '1403/08/12' },
  { id: 'l5', number: '۱۴۰۳/۰۰۵', date: '1403/08/11', subject: 'درخواست تعمیر دستگاه پاستوریزاتور', sender: 'مدیر تولید لبنیات', recipient: 'واحد IT و تعمیرات', cc: ['مدیر کارخانه'], factoryId: 'dairy', department: 'تولید', type: 'internal', priority: 'urgent', confidentiality: 'internal', status: 'pending', description: 'خرابی دستگاه پاستوریزاتور خط ۲ - نیاز به تعمیر فوری', attachments: 2, assignee: 'رضا نوری', deadline: '1403/08/12', createdAt: '1403/08/11' },
  { id: 'l6', number: '۱۴۰۳/۰۰۶', date: '1403/08/10', subject: 'قرارداد خدمات نظافت و نگهداری', sender: 'شرکت خدماتی پاک‌ساز', recipient: 'مدیر اداری', cc: [], factoryId: 'bamze', department: 'اداری', type: 'outgoing', priority: 'low', confidentiality: 'internal', status: 'draft', description: 'پیش‌نویس قرارداد خدمات نظافت سالانه', attachments: 4, assignee: 'فاطمه محمدی', deadline: '1403/08/25', createdAt: '1403/08/10' },
  { id: 'l7', number: '۱۴۰۳/۰۰۷', date: '1403/08/09', subject: 'گزارش حسابرسی مالی فصل دوم', sender: 'حسابرس مستقل', recipient: 'مدیرعامل گروه', cc: ['مدیر مالی'], factoryId: 'golden', department: 'مالی', type: 'financial', priority: 'high', confidentiality: 'confidential', status: 'in-review', description: 'گزارش حسابرسی فصل دوم ۱۴۰۳', attachments: 5, assignee: 'امیر حسینی', deadline: '1403/08/22', createdAt: '1403/08/09' },
  { id: 'l8', number: '۱۴۰۳/۰۰۸', date: '1403/08/08', subject: 'دعوت‌نامه جلسه هیئت مدیره', sender: 'دبیرخانه', recipient: 'اعضای هیئت مدیره', cc: [], factoryId: 'group' as any, department: 'مدیریت مرکزی', type: 'management', priority: 'high', confidentiality: 'internal', status: 'approved', description: 'دعوت به جلسه هیئت مدیره در تاریخ ۱۴۰۳/۰۸/۲۰', attachments: 1, assignee: 'سارا جعفری', deadline: '1403/08/15', createdAt: '1403/08/08' },
];

export const meetings: Meeting[] = [
  { id: 'm1', title: 'جلسه هیئت مدیره - بررسی عملکرد فصلی', date: '1403/08/20', time: '10:00', location: 'سالن جلسات مدیریت مرکزی', factoryId: 'group' as any, participants: ['علی رضایی', 'فاطمه محمدی', 'حسین کریمی', 'امیر حسینی', 'رضا نوری'], agenda: 'بررسی گزارش عملکرد فصل دوم، بودجه سال آینده، برنامه توسعه', status: 'scheduled', minutes: '', resolutions: [] },
  { id: 'm2', title: 'جلسه هماهنگی تولید - کارخانه طلایی', date: '1403/08/16', time: '14:00', location: 'اتاق جلسات کارخانه طلایی', factoryId: 'golden', participants: ['حسین کریمی', 'مدیر تولید', 'مدیر کنترل کیفیت'], agenda: 'بررسی خط تولید، کیفیت محصول، برنامه تولید هفته آینده', status: 'scheduled', minutes: '', resolutions: [] },
  { id: 'm3', title: 'جلسه بحران - خرابی دستگاه پاستوریزاتور', date: '1403/08/12', time: '09:00', location: 'سالن جلسات کارخانه لبنیات', factoryId: 'dairy', participants: ['رضا نوری', 'مدیر کارخانه لبنیات', 'مدیر تولید'], agenda: 'بررسی خرابی دستگاه، برنامه تعمیر، تأثیر بر تولید', status: 'completed', minutes: 'جلسه در ساعت ۹:۰۰ آغاز شد. پس از بررسی، تصمیم به تعویض قطعه معیوب گرفته شد.', resolutions: [
    { id: 'r1', text: 'تعویض قطعه معیوب دستگاه پاستوریزاتور', assignee: 'رضا نوری', deadline: '1403/08/14', status: 'completed' },
    { id: 'r2', text: 'تهیه گزارش تأثیر بر تولید', assignee: 'مدیر تولید', deadline: '1403/08/15', status: 'overdue' },
  ] },
];

export const tasks: Task[] = [
  { id: 't1', title: 'تهیه گزارش عملکرد فصلی', description: 'تهیه گزارش جامع عملکرد سه کارخانه برای هیئت مدیره', assignee: 'فاطمه محمدی', supervisor: 'علی رضایی', priority: 'high', status: 'in-progress', progress: 65, deadline: '1403/08/18', factoryId: 'golden', createdAt: '1403/08/10' },
  { id: 't2', title: 'بررسی قرارداد تأمین مواد', description: 'بررسی و تمدید قرارداد تأمین ذرت و سویا', assignee: 'امیر حسینی', supervisor: 'علی رضایی', priority: 'high', status: 'todo', progress: 0, deadline: '1403/08/20', factoryId: 'golden', createdAt: '1403/08/12' },
  { id: 't3', title: 'تعمیر دستگاه پاستوریزاتور', description: 'تعویض قطعه معیوب و راه‌اندازی مجدد دستگاه', assignee: 'رضا نوری', supervisor: 'حسین کریمی', priority: 'urgent', status: 'in-progress', progress: 80, deadline: '1403/08/14', factoryId: 'dairy', createdAt: '1403/08/11' },
  { id: 't4', title: 'ثبت اطلاعات کارکنان جدید', description: 'ثبت پرونده ۵ کارمند جدید در سیستم', assignee: 'مریم احمدی', supervisor: 'فاطمه محمدی', priority: 'medium', status: 'done', progress: 100, deadline: '1403/08/15', factoryId: 'bamze', createdAt: '1403/08/08' },
  { id: 't5', title: 'پشتیبان‌گیری هفتگی', description: 'اجرای پشتیبان‌گیری کامل و بررسی سلامت فایل', assignee: 'رضا نوری', supervisor: 'علی رضایی', priority: 'medium', status: 'review', progress: 90, deadline: '1403/08/17', factoryId: 'dairy', createdAt: '1403/08/14' },
];

export const contracts: Contract[] = [
  { id: 'c1', number: 'Q-1403-001', counterparty: 'شرکت تأمین مواد غذایی پارس', subject: 'تأمین ذرت و سویا', amount: 4500000000, startDate: '1403/01/01', endDate: '1403/12/29', factoryId: 'golden', status: 'active', owner: 'امیر حسینی', attachments: 3 },
  { id: 'c2', number: 'Q-1403-002', counterparty: 'شرکت ماشین‌سازی تبریز', subject: 'خرید خط تولید جدید', amount: 12000000000, startDate: '1403/03/01', endDate: '1403/09/30', factoryId: 'bamze', status: 'expiring', owner: 'حسین کریمی', attachments: 5 },
  { id: 'c3', number: 'Q-1403-003', counterparty: 'شرکت خدماتی پاک‌ساز', subject: 'خدمات نظافت و نگهداری', amount: 850000000, startDate: '1403/01/01', endDate: '1403/06/31', factoryId: 'bamze', status: 'expired', owner: 'فاطمه محمدی', attachments: 2 },
  { id: 'c4', number: 'Q-1403-004', counterparty: 'شرکت بسته‌بندی البرز', subject: 'تأمین بسته‌بندی محصولات', amount: 2300000000, startDate: '1403/04/01', endDate: '1404/03/31', factoryId: 'dairy', status: 'active', owner: 'امیر حسینی', attachments: 4 },
];

export const purchaseRequests: PurchaseRequest[] = [
  { id: 'p1', number: 'KH-001', requester: 'حسین کریمی', department: 'تولید', factoryId: 'golden', description: 'ذرت خوراکی - ۵۰ تن', quantity: 50, priority: 'high', status: 'pending', createdAt: '1403/08/14', estimatedCost: 1250000000 },
  { id: 'p2', number: 'KH-002', requester: 'مدیر کنترل کیفیت', department: 'کنترل کیفیت', factoryId: 'dairy', description: 'کیت‌های آزمایشگاهی', quantity: 20, priority: 'medium', status: 'approved', createdAt: '1403/08/12', estimatedCost: 45000000 },
  { id: 'p3', number: 'KH-003', requester: 'رضا نوری', department: 'IT', factoryId: 'dairy', description: 'قطعه یدکی پاستوریزاتور', quantity: 2, priority: 'urgent', status: 'in-progress', createdAt: '1403/08/11', estimatedCost: 180000000 },
  { id: 'p4', number: 'KH-004', requester: 'فاطمه محمدی', department: 'اداری', factoryId: 'bamze', description: 'لوازم اداری و نوشت‌افزار', quantity: 1, priority: 'low', status: 'completed', createdAt: '1403/08/05', estimatedCost: 15000000 },
];

export const assets: Asset[] = [
  { id: 'a1', code: 'AS-001', name: 'دستگاه پاستوریزاتور خط ۱', factoryId: 'dairy', location: 'سالن تولید A', owner: 'مدیر تولید', purchaseDate: '1399/05/10', status: 'active', condition: 'خوب' },
  { id: 'a2', code: 'AS-002', name: 'دستگاه پاستوریزاتور خط ۲', factoryId: 'dairy', location: 'سالن تولید A', owner: 'مدیر تولید', purchaseDate: '1400/02/15', status: 'broken', condition: 'معیوب' },
  { id: 'a3', code: 'AS-003', name: 'میکسر صنعتی', factoryId: 'golden', location: 'سالن تولید', owner: 'حسین کریمی', purchaseDate: '1398/08/20', status: 'active', condition: 'خوب' },
  { id: 'a4', code: 'AS-004', name: 'سرور اصلی', factoryId: 'dairy', location: 'اتاق سرور', owner: 'رضا نوری', purchaseDate: '1401/01/10', status: 'active', condition: 'عالی' },
  { id: 'a5', code: 'AS-005', name: 'پرینتر صنعتی', factoryId: 'bamze', location: 'اداری', owner: 'فاطمه محمدی', purchaseDate: '1402/03/05', status: 'maintenance', condition: 'نیاز به سرویس' },
];

export const supportTickets: SupportTicket[] = [
  { id: 's1', number: 'TK-001', title: 'عدم دسترسی به سیستم حسابداری', requester: 'امیر حسینی', factoryId: 'bamze', category: 'software', priority: 'high', status: 'open', assignee: 'رضا نوری', createdAt: '1403/08/15' },
  { id: 's2', number: 'TK-002', title: 'خرابی پرینتر اداری', requester: 'سارا جعفری', factoryId: 'golden', category: 'printer', priority: 'medium', status: 'in-progress', assignee: 'رضا نوری', createdAt: '1403/08/14' },
  { id: 's3', number: 'TK-003', title: 'قطعی شبکه سالن تولید', requester: 'حسین کریمی', factoryId: 'golden', category: 'network', priority: 'urgent', status: 'resolved', assignee: 'رضا نوری', createdAt: '1403/08/13', resolvedAt: '1403/08/13' },
  { id: 's4', number: 'TK-004', title: 'نصب نرم‌افزار جدید', requester: 'مریم احمدی', factoryId: 'bamze', category: 'software', priority: 'low', status: 'closed', assignee: 'رضا نوری', createdAt: '1403/08/10', resolvedAt: '1403/08/11' },
];

export const documents: Document[] = [
  { id: 'd1', name: 'قرارداد تأمین ذرت و سویا.pdf', type: 'PDF', folder: 'قراردادها', factoryId: 'golden', confidentiality: 'confidential', owner: 'امیر حسینی', createdAt: '1403/01/15', size: '2.4 MB', version: 3 },
  { id: 'd2', name: 'بخشنامه تغییر ساعات کاری.pdf', type: 'PDF', folder: 'بخشنامه‌ها', factoryId: 'golden', confidentiality: 'public', owner: 'فاطمه محمدی', createdAt: '1403/08/12', size: '0.5 MB', version: 1 },
  { id: 'd3', name: 'گزارش حسابرسی فصل دوم.xlsx', type: 'Excel', folder: 'گزارش‌ها', factoryId: 'golden', confidentiality: 'confidential', owner: 'امیر حسینی', createdAt: '1403/08/09', size: '1.8 MB', version: 2 },
  { id: 'd4', name: 'پرونده پرسنلی - علی رضایی.pdf', type: 'PDF', folder: 'مدارک پرسنلی', factoryId: 'golden', confidentiality: 'secret', owner: 'مریم احمدی', createdAt: '1395/03/12', size: '5.2 MB', version: 1 },
  { id: 'd5', name: 'دستورالعمل کنترل کیفیت.docx', type: 'Word', folder: 'دستورالعمل‌ها', factoryId: 'dairy', confidentiality: 'internal', owner: 'زهرا کاظمی', createdAt: '1402/11/20', size: '1.1 MB', version: 4 },
];

export const notifications: Notification[] = [
  { id: 'n1', title: 'نامه جدید', message: 'نامه ۱۴۰۳/۰۰۱ از شرکت تأمین مواد غذایی پارس دریافت شد', type: 'info', read: false, createdAt: '10 دقیقه پیش' },
  { id: 'n2', title: 'تأیید درخواست', message: 'درخواست خرید KH-002 تأیید شد', type: 'success', read: false, createdAt: '1 ساعت پیش' },
  { id: 'n3', title: 'مهلت نزدیک', message: 'مهلت پاسخگویی به نامه ۱۴۰۳/۰۰۵ فردا به پایان می‌رسد', type: 'warning', read: false, createdAt: '2 ساعت پیش' },
  { id: 'n4', title: 'تأخیر در مصوبه', message: 'مصوبه r2 از جلسه بحران عقب افتاده است', type: 'error', read: true, createdAt: '5 ساعت پیش' },
  { id: 'n5', title: 'جلسه جدید', message: 'جلسه هیئت مدیره در تاریخ ۱۴۰۳/۰۸/۲۰ برنامه‌ریزی شد', type: 'info', read: true, createdAt: '1 روز پیش' },
];

export const leaveRequests: LeaveRequest[] = [
  { id: 'lv1', employee: 'مریم احمدی', type: 'استحقاقی', startDate: '1403/08/20', endDate: '1403/08/22', days: 3, status: 'pending', factoryId: 'bamze' },
  { id: 'lv2', employee: 'رضا نوری', type: 'استعلاجی', startDate: '1403/08/18', endDate: '1403/08/19', days: 2, status: 'approved', factoryId: 'dairy' },
  { id: 'lv3', employee: 'سارا جعفری', type: 'استحقاقی', startDate: '1403/09/01', endDate: '1403/09/05', days: 5, status: 'pending', factoryId: 'golden' },
];

export const missionRequests: MissionRequest[] = [
  { id: 'ms1', employee: 'حسین کریمی', destination: 'تهران - وزارت جهاد کشاورزی', purpose: 'جلسه هماهنگی تأمین مواد', startDate: '1403/08/25', endDate: '1403/08/26', estimatedCost: 5000000, status: 'approved', factoryId: 'golden' },
  { id: 'ms2', employee: 'زهرا کاظمی', destination: 'مشهد - نمایشگاه صنایع غذایی', purpose: 'بازدید از نمایشگاه', startDate: '1403/09/10', endDate: '1403/09/12', estimatedCost: 8000000, status: 'pending', factoryId: 'dairy' },
];

// Chart data
export const monthlyLettersData = [
  { month: 'فروردین', incoming: 120, outgoing: 95, internal: 60 },
  { month: 'اردیبهشت', incoming: 135, outgoing: 110, internal: 70 },
  { month: 'خرداد', incoming: 150, outgoing: 125, internal: 80 },
  { month: 'تیر', incoming: 140, outgoing: 115, internal: 75 },
  { month: 'مرداد', incoming: 165, outgoing: 130, internal: 90 },
  { month: 'شهریور', incoming: 180, outgoing: 145, internal: 95 },
  { month: 'مهر', incoming: 170, outgoing: 135, internal: 85 },
  { month: 'آبان', incoming: 195, outgoing: 160, internal: 100 },
];

export const factoryComparisonData = [
  { name: 'طلایی', letters: 450, tasks: 85, meetings: 24, contracts: 18 },
  { name: 'بامزه', letters: 320, tasks: 62, meetings: 18, contracts: 12 },
  { name: 'لبنیات', letters: 510, tasks: 98, meetings: 30, contracts: 22 },
];

export const taskStatusData = [
  { name: 'انجام‌نشده', value: 12, color: '#ef4444' },
  { name: 'در حال انجام', value: 28, color: '#f59e0b' },
  { name: 'در بررسی', value: 8, color: '#3b82f6' },
  { name: 'انجام‌شده', value: 45, color: '#10b981' },
];

export const systemHealth = {
  cpu: 34,
  ram: 62,
  disk: 48,
  dbConnections: 24,
  apiResponseTime: 120,
  uptime: '99.97%',
  lastBackup: '1403/08/15 - 02:00',
  backupSize: '4.2 GB',
  activeUsers: 47,
  totalRequests: 1248,
};