import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';

import {
  LayoutDashboard, Mail, FileText, Users, Calendar, CheckSquare,
  FileSignature, ShoppingCart, Package, Headphones, FolderOpen,
  Bell, Search, Brain, Shield, BarChart3, Settings, Workflow,
  Database, Server, ChevronLeft, ChevronRight, Building2,
  LogOut, ClipboardList, Activity, Plug, ShieldCheck, X, Palette,
  Crown, Network, Map, LayoutGrid, GraduationCap, Sprout, PawPrint, FlaskConical, BellRing, ScanLine
} from 'lucide-react';
import { enterpriseModules } from '../../data/enterpriseModules';
import { trainingFor } from '../../lib/training';

type MenuItem = { path: string; label: string; icon: typeof Mail; requires?: string };

const menuGroups: { title: string; items: MenuItem[] }[] = [
  {
    title: 'اصلی',
    items: [
      { path: '/', label: 'داشبورد مرکزی', icon: LayoutDashboard },
      { path: '/dashboard/factory', label: 'داشبورد کارخانه', icon: Building2 },
      { path: '/cartable', label: 'کارتابل من', icon: ClipboardList },
    ],
  },
  {
    title: 'هلدینگ',
    items: [
      { path: '/dashboard/ceo', label: 'داشبورد مدیرعامل', icon: Crown },
      { path: '/dashboard/sector/agri', label: 'داشبورد کشاورزی', icon: Sprout },
      { path: '/dashboard/sector/livestock', label: 'داشبورد دامپروری', icon: PawPrint },
      { path: '/org', label: 'ساختار سازمانی', icon: Network },
      { path: '/roadmap', label: 'نقشه راه و وضعیت', icon: Map },
    ],
  },
  {
    title: 'ماژول‌های سازمانی',
    items: [
      { path: '/quality', label: 'کنترل کیفیت و آزمایشگاه', icon: FlaskConical },
      ...enterpriseModules.map((module) => ({ path: module.path, label: module.title, icon: module.icon })),
    ],
  },
  {
    title: 'مکاتبات',
    items: [
      { path: '/letters', label: 'نامه‌ها و مکاتبات', icon: Mail },
      { path: '/secretariat', label: 'دبیرخانه', icon: FileText },
      { path: '/documents', label: 'اسناد و بایگانی', icon: FolderOpen },
    ],
  },
  {
    title: 'مدیریت',
    items: [
      { path: '/hr', label: 'منابع انسانی', icon: Users },
      { path: '/meetings', label: 'جلسات و مصوبات', icon: Calendar },
      { path: '/tasks', label: 'وظایف و پروژه‌ها', icon: CheckSquare },
      { path: '/contracts', label: 'قراردادها و حقوقی', icon: FileSignature },
      { path: '/procurement', label: 'خرید و تأمین', icon: ShoppingCart },
      { path: '/assets', label: 'اموال و تجهیزات', icon: Package },
      { path: '/support', label: 'پشتیبانی IT', icon: Headphones },
    ],
  },
  {
    title: 'هوشمند',
    items: [
      { path: '/workflows', label: 'گردش کار', icon: Workflow },
      { path: '/ai/hub', label: 'مرکز هوش مصنوعی', icon: LayoutGrid },
      { path: '/ai', label: 'دستیار هوش مصنوعی', icon: Brain },
      { path: '/forms', label: 'فرم‌ساز', icon: FileText },
      { path: '/reports', label: 'گزارش‌گیری', icon: BarChart3 },
      { path: '/training', label: 'مرکز آموزش', icon: GraduationCap },
      { path: '/analytics', label: 'تحلیل و شاخص‌ها', icon: Activity },
      { path: '/insights', label: 'هشدارهای هوشمند', icon: BellRing },
      { path: '/scan', label: 'اسکن QR و بارکد', icon: ScanLine },
    ],
  },
  {
    title: 'سیستم',
    items: [
      { path: '/notifications', label: 'اعلان‌ها', icon: Bell },
      { path: '/search', label: 'جستجوی سراسری', icon: Search },
      { path: '/backup', label: 'پشتیبان‌گیری', icon: Database, requires: 'مدیریت دسترسی' },
      { path: '/audit', label: 'تاریخچه رویدادها', icon: ShieldCheck },
      { path: '/integrations', label: 'اتصال سامانه‌ها', icon: Plug },
      { path: '/system', label: 'کنترل سیستم', icon: Server, requires: 'مدیریت دسترسی' },
      { path: '/users', label: 'کاربران و دسترسی', icon: Shield, requires: 'مدیریت دسترسی' },
      { path: '/appearance', label: 'شخصی‌سازی ظاهر', icon: Palette },
      { path: '/settings', label: 'تنظیمات', icon: Settings },
    ],
  },
];

export function Sidebar() {
  const { sidebarCollapsed, toggleSidebar, selectedFactory, setSelectedFactory, factories, mobileMenuOpen, setMobileMenuOpen } = useApp();
  const { user, logout, hasPermission } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [filter, setFilter] = useState('');

  useEffect(() => { setMobileMenuOpen(false); }, [location.pathname]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setMobileMenuOpen(false); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [mobileMenuOpen, setMobileMenuOpen]);

  const groups = useMemo(() => {
    const term = filter.trim();
    return menuGroups
      .map((group) => ({
        ...group,
        items: group.items.filter((item) => {
          if (item.requires && !hasPermission(item.requires)) return false;
          return !term || item.label.includes(term);
        }),
      }))
      .filter((group) => group.items.length > 0);
  }, [filter, hasPermission]);

  return (
    <aside
      aria-label="منوی اصلی"
      className={`gg-sidebar fixed top-0 right-0 z-40 flex h-full flex-col border-l transition-all duration-300
        ${mobileMenuOpen ? 'flex' : 'hidden'} lg:flex
        ${sidebarCollapsed ? 'w-20' : 'w-72'}`}
    >
      {/* نشان برند */}
      <div className={`flex items-center gap-3 border-b border-[color:var(--gg-sidebar-border)] px-3 py-4 ${sidebarCollapsed ? 'justify-center' : ''}`}>
        <div className="gg-logo grid h-11 w-11 shrink-0 place-items-center rounded-xl font-extrabold shadow-lg">
          GG
        </div>
        {!sidebarCollapsed && (
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-sm font-extrabold tracking-wide text-[color:var(--gg-sidebar-text)]">GOLDEN GROUP</h1>
            <p className="truncate text-[11px] text-[color:var(--gg-sidebar-active)]">سامانه اتوماسیون اداری</p>
          </div>
        )}
        <button
          onClick={toggleSidebar}
          aria-label={sidebarCollapsed ? 'بازکردن منو' : 'جمع‌کردن منو'}
          className="hidden shrink-0 rounded-lg p-1.5 text-[color:var(--gg-sidebar-muted)] transition-colors hover:bg-[color:var(--gg-sidebar-hover)] hover:text-[color:var(--gg-sidebar-active)] lg:block"
        >
          {sidebarCollapsed ? <ChevronLeft size={16} /> : <ChevronRight size={16} />}
        </button>
        <button
          onClick={() => setMobileMenuOpen(false)}
          aria-label="بستن منو"
          className="rounded-lg p-1.5 text-[color:var(--gg-sidebar-muted)] transition-colors hover:bg-[color:var(--gg-sidebar-hover)] hover:text-[color:var(--gg-sidebar-active)] lg:hidden"
        >
          <X size={18} />
        </button>
      </div>

      {/* انتخاب مجموعه */}
      {!sidebarCollapsed && (
        <div className="border-b border-[color:var(--gg-sidebar-border)] px-3 py-3">
          <label htmlFor="sidebar-factory" className="mb-1.5 block text-[10px] font-semibold uppercase tracking-widest text-[color:var(--gg-sidebar-muted)]">مجموعه فعال</label>
          <select
            id="sidebar-factory"
            value={selectedFactory}
            onChange={(event) => setSelectedFactory(event.target.value as typeof selectedFactory)}
            className="w-full cursor-pointer rounded-lg border border-[color:var(--gg-sidebar-border)] bg-[color:var(--gg-sidebar-hover)] px-3 py-2 text-sm text-[color:var(--gg-sidebar-text)] focus:border-gold-500/60 focus:outline-none focus:ring-2 focus:ring-gold-500/25"
          >
            <option value="all" className="text-brand-900">همه مجموعه‌ها</option>
            {factories.map((factory) => (
              <option key={factory.id} value={factory.id} className="text-brand-900">{factory.name}</option>
            ))}
          </select>
        </div>
      )}

      {/* جست‌وجوی سریع منو */}
      {!sidebarCollapsed && (
        <div className="px-3 pt-3">
          <div className="relative">
            <Search size={14} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[color:var(--gg-sidebar-muted)]" />
            <input
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
              placeholder="جست‌وجوی منو"
              aria-label="جست‌وجوی منو"
              className="w-full rounded-lg border border-[color:var(--gg-sidebar-border)] bg-[color:var(--gg-sidebar-hover)] py-2 pr-8 pl-2 text-xs text-[color:var(--gg-sidebar-text)] placeholder:text-[color:var(--gg-sidebar-muted)] focus:border-gold-500/50 focus:outline-none"
            />
          </div>
        </div>
      )}

      {/* فهرست منو */}
      <nav className="flex-1 overflow-y-auto px-2 py-3">
        {groups.map((group) => (
          <div key={group.title} className="mb-4">
            {!sidebarCollapsed && (
              <p className="mb-1.5 px-3 text-[10px] font-bold uppercase tracking-widest text-[color:var(--gg-sidebar-muted)]">{group.title}</p>
            )}
            {group.items.map((item) => {
              const Icon = item.icon;
              const active = location.pathname === item.path;
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  aria-current={active ? 'page' : undefined}
                  className={`group relative mb-1 flex items-center gap-3 rounded-xl px-3 py-2.5 transition-all duration-200
                    ${sidebarCollapsed ? 'justify-center' : ''}
                    ${active ? 'gg-sidebar-link-active shadow-inner' : 'gg-sidebar-link'}`}
                  title={sidebarCollapsed ? item.label : undefined}
                  data-help={`${item.label} — ${trainingFor(item.path).purpose}`}
                >
                  {active && <span className="absolute inset-y-1.5 right-0 w-[3px] rounded-full bg-[color:var(--gg-sidebar-active)]" aria-hidden />}
                  <Icon size={19} className="shrink-0" aria-hidden />
                  {!sidebarCollapsed && <span className="truncate text-[13px] font-medium">{item.label}</span>}
                </Link>
              );
            })}
          </div>
        ))}
        {!groups.length && !sidebarCollapsed && (
          <p className="px-3 py-6 text-center text-xs text-[color:var(--gg-sidebar-muted)]">موردی یافت نشد.</p>
        )}
      </nav>

      {/* کاربر */}
      <div className="border-t border-[color:var(--gg-sidebar-border)] p-3">
        <div className={`flex items-center gap-3 ${sidebarCollapsed ? 'justify-center' : ''}`}>
          <div className="gg-logo grid h-9 w-9 shrink-0 place-items-center rounded-full text-sm font-bold">
            {user ? user.name[0] + (user.name.split(' ')[1]?.[0] ?? '') : 'GG'}
          </div>
          {!sidebarCollapsed && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-semibold text-[color:var(--gg-sidebar-text)]">{user?.name ?? 'کاربر مهمان'}</p>
              <p className="truncate text-[11px] text-[color:var(--gg-sidebar-muted)]">{user?.role ?? '—'}</p>
            </div>
          )}
          {!sidebarCollapsed && user && (
            <button
              onClick={async () => {
                await logout();
                navigate('/login', { replace: true });
              }}
              title="خروج از حساب"
              aria-label="خروج از حساب"
              className="rounded-lg p-1.5 text-[color:var(--gg-sidebar-muted)] transition-colors hover:bg-[color:var(--gg-sidebar-hover)] hover:text-red-300"
            >
              <LogOut size={16} />
            </button>
          )}
        </div>
        {!sidebarCollapsed && (
          <p className="mt-3 text-center text-[10px] text-[color:var(--gg-sidebar-muted)]">طراحی و توسعه: مهدی دهقانی</p>
        )}
      </div>
    </aside>
  );
}
