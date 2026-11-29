import { useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';

import {
  LayoutDashboard, Mail, FileText, Users, Calendar, CheckSquare,
  FileSignature, ShoppingCart, Package, Headphones, FolderOpen,
  Bell, Search, Brain, Shield, BarChart3, Settings, Workflow,
  Database, Server, ChevronLeft, ChevronRight, Building2,
  LogOut, ClipboardList, Activity, Plug, ShieldCheck
} from 'lucide-react';

const menuGroups = [
  {
    title: 'اصلی',
    items: [
      { path: '/', label: 'داشبورد مرکزی', icon: LayoutDashboard },
      { path: '/dashboard/factory', label: 'داشبورد کارخانه', icon: Building2 },
      { path: '/cartable', label: 'کارتابل من', icon: ClipboardList },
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
      { path: '/ai', label: 'دستیار هوش مصنوعی', icon: Brain },
      { path: '/forms', label: 'فرم‌ساز', icon: FileText },
      { path: '/reports', label: 'گزارش‌گیری', icon: BarChart3 },
      { path: '/analytics', label: 'تحلیل و شاخص‌ها', icon: Activity },
    ],
  },
  {
    title: 'سیستم',
    items: [
      { path: '/notifications', label: 'اعلان‌ها', icon: Bell },
      { path: '/search', label: 'جستجوی سراسری', icon: Search },
      { path: '/backup', label: 'پشتیبان‌گیری', icon: Database },
      { path: '/audit', label: 'تاریخچه رویدادها', icon: ShieldCheck },
      { path: '/integrations', label: 'اتصال سامانه‌ها', icon: Plug },
      { path: '/system', label: 'کنترل سیستم', icon: Server },
      { path: '/users', label: 'کاربران و دسترسی', icon: Shield },
      { path: '/settings', label: 'تنظیمات', icon: Settings },
    ],
  },
];

export function Sidebar() {
  const { sidebarCollapsed, toggleSidebar, selectedFactory, setSelectedFactory, factories, mobileMenuOpen, setMobileMenuOpen } = useApp();
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => { setMobileMenuOpen(false); }, [location.pathname, setMobileMenuOpen]);

  return (
    <aside
      aria-label="منوی اصلی"
      className={`fixed top-0 right-0 h-full z-40 transition-all duration-300 flex-col lg:flex
        bg-gradient-to-b from-slate-900 via-slate-900 to-slate-950 text-white
        border-l border-slate-800/50
        ${mobileMenuOpen ? 'flex' : 'hidden'}
        ${sidebarCollapsed ? 'w-20' : 'w-72'}`}
    >
      {/* Logo */}
      <div className="flex items-center gap-3 px-4 py-5 border-b border-slate-800/50">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500 to-amber-500 flex items-center justify-center font-bold text-white shadow-lg flex-shrink-0">
          GG
        </div>
        {!sidebarCollapsed && (
          <div className="flex-1 min-w-0">
            <h1 className="text-sm font-bold text-white truncate">GOLDEN GROUP</h1>
            <p className="text-xs text-slate-400 truncate">Smart Office</p>
          </div>
        )}
        <button onClick={toggleSidebar} className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-colors flex-shrink-0">
          {sidebarCollapsed ? <ChevronLeft size={16} /> : <ChevronRight size={16} />}
        </button>
      </div>

      {/* Factory selector */}
      {!sidebarCollapsed && (
        <div className="px-3 py-3 border-b border-slate-800/50">
          <label className="text-xs text-slate-500 mb-1.5 block">مجموعه فعال</label>
          <select
            value={selectedFactory}
            onChange={(e) => setSelectedFactory(e.target.value as any)}
            className="w-full bg-slate-800/80 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
          >
            <option value="all">همه مجموعه‌ها</option>
            {factories.map(f => (
              <option key={f.id} value={f.id}>{f.name}</option>
            ))}
          </select>
        </div>
      )}

      {/* Menu */}
      <nav className="flex-1 overflow-y-auto py-3 px-2">
        {menuGroups.map((group) => (
          <div key={group.title} className="mb-4">
            {!sidebarCollapsed && (
              <p className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold px-3 mb-2">{group.title}</p>
            )}
            {group.items.map((item) => {
              const Icon = item.icon;
              const active = location.pathname === item.path;
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-xl mb-1 transition-all duration-200 group
                    ${active
                      ? 'bg-gradient-to-l from-emerald-600/20 to-emerald-500/10 text-emerald-400 border-r-2 border-emerald-500'
                      : 'text-slate-400 hover:text-white hover:bg-slate-800/60'}`}
                  title={sidebarCollapsed ? item.label : undefined}
                >
                  <Icon size={20} className="flex-shrink-0" />
                  {!sidebarCollapsed && <span className="text-sm font-medium truncate">{item.label}</span>}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Footer with optional user section */}
      <div className="p-3 border-t border-slate-800/50">
        <div className={`flex items-center gap-3 ${sidebarCollapsed ? 'justify-center' : ''}`}>
          <div className="w-9 h-9 rounded-full bg-gradient-to-br from-emerald-500 to-amber-500 flex items-center justify-center text-white text-sm font-bold flex-shrink-0">
            {user ? user.name[0] + (user.name.split(' ')[1]?.[0] ?? '') : 'GG'}
          </div>
          {!sidebarCollapsed && (
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-white truncate">{user?.name ?? 'کاربر مهمان'}</p>
              <p className="text-xs text-slate-400 truncate">{user?.role ?? '—'}</p>
            </div>
          )}
          {!sidebarCollapsed && user && (
            <button
              onClick={async () => {
                await logout();
                navigate('/login', { replace: true });
              }}
              className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-red-400 transition-colors"
            >
              <LogOut size={16} />
            </button>
          )}
        </div>
      </div>
    </aside>
  );
}