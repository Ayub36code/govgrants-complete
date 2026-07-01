// src/components/layout/dashboard-shell.tsx
'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '@/hooks/use-auth';
import { useNotificationsStore } from '@/store/notifications.store';
import { wsService } from '@/services/websocket.service';
import { useAuthStore } from '@/store/auth.store';
import { cn, getInitials } from '@/lib/utils';
import {
  LayoutDashboard, Users, FolderKanban, GitBranch, FileText,
  ArrowDownCircle, Wallet, BarChart3, Shield, Bell, Settings,
  LogOut, Menu, X, ChevronDown, Sun, Moon, Building2,
  ClipboardList, MapPin, Award,
} from 'lucide-react';
import { useTheme } from 'next-themes';
import { NotificationsDropdown } from '@/components/dashboard/notifications-dropdown';

const navItems = [
  { label: 'Dashboard', href: '/admin', icon: LayoutDashboard, roles: ['SUPER_ADMIN', 'GOVERNMENT_ADMIN'] },
  { label: 'Dashboard', href: '/government', icon: LayoutDashboard, roles: ['MINISTRY_OFFICER', 'DISTRICT_OFFICER'] },
  { label: 'Dashboard', href: '/leader', icon: LayoutDashboard, roles: ['GROUP_LEADER'] },
  { label: 'Dashboard', href: '/member', icon: LayoutDashboard, roles: ['GROUP_MEMBER'] },
  { label: 'Categories', href: '/categories', icon: FolderKanban, roles: ['SUPER_ADMIN', 'GOVERNMENT_ADMIN', 'MINISTRY_OFFICER'] },
  { label: 'Groups', href: '/groups', icon: Users, roles: ['SUPER_ADMIN', 'GOVERNMENT_ADMIN', 'MINISTRY_OFFICER', 'DISTRICT_OFFICER', 'GROUP_LEADER', 'GROUP_MEMBER'] },
  { label: 'Grants', href: '/grants', icon: Award, roles: ['SUPER_ADMIN', 'GOVERNMENT_ADMIN', 'MINISTRY_OFFICER', 'DISTRICT_OFFICER', 'GROUP_LEADER', 'GROUP_MEMBER', 'AUDITOR'] },
  { label: 'Applications', href: '/grants?tab=applications', icon: ClipboardList, roles: ['SUPER_ADMIN', 'GOVERNMENT_ADMIN', 'MINISTRY_OFFICER', 'DISTRICT_OFFICER', 'GROUP_LEADER'] },
  { label: 'Projects', href: '/projects', icon: MapPin, roles: ['SUPER_ADMIN', 'GOVERNMENT_ADMIN', 'MINISTRY_OFFICER', 'DISTRICT_OFFICER', 'GROUP_LEADER', 'GROUP_MEMBER', 'AUDITOR'] },
  { label: 'Withdrawals', href: '/withdrawals', icon: ArrowDownCircle, roles: ['SUPER_ADMIN', 'GOVERNMENT_ADMIN', 'FINANCIAL_OFFICER', 'GROUP_LEADER', 'GROUP_MEMBER'] },
  { label: 'Finance', href: '/finance', icon: Wallet, roles: ['SUPER_ADMIN', 'GOVERNMENT_ADMIN', 'FINANCIAL_OFFICER', 'AUDITOR'] },
  { label: 'Analytics', href: '/analytics', icon: BarChart3, roles: ['SUPER_ADMIN', 'GOVERNMENT_ADMIN', 'MINISTRY_OFFICER', 'DISTRICT_OFFICER', 'AUDITOR'] },
  { label: 'Audit Logs', href: '/audit', icon: Shield, roles: ['SUPER_ADMIN', 'GOVERNMENT_ADMIN', 'AUDITOR'] },
  { label: 'Users', href: '/users', icon: Users, roles: ['SUPER_ADMIN', 'GOVERNMENT_ADMIN'] },
  { label: 'Settings', href: '/settings', icon: Settings, roles: ['SUPER_ADMIN', 'GOVERNMENT_ADMIN', 'GROUP_LEADER', 'GROUP_MEMBER', 'MINISTRY_OFFICER', 'DISTRICT_OFFICER', 'FINANCIAL_OFFICER', 'AUDITOR'] },
];

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const pathname = usePathname();
  const { user, logout, roles } = useAuth();
  const { theme, setTheme } = useTheme();
  const { unreadCount } = useNotificationsStore();
  const { accessToken } = useAuthStore();

  useEffect(() => {
    if (accessToken) wsService.connect(accessToken);
    return () => wsService.disconnect();
  }, [accessToken]);

  const visibleNav = navItems.filter((item) =>
    item.roles.some((r) => roles.includes(r)),
  );
  // Deduplicate dashboard entries
  const seen = new Set<string>();
  const uniqueNav = visibleNav.filter((item) => {
    if (seen.has(item.href)) return false;
    seen.add(item.href);
    return true;
  });

  const Sidebar = ({ mobile = false }: { mobile?: boolean }) => (
    <div className={cn(
      'flex flex-col h-full bg-white dark:bg-gray-950 border-r border-gray-200 dark:border-gray-800',
      mobile ? 'w-72' : sidebarOpen ? 'w-64' : 'w-16',
      'transition-all duration-300',
    )}>
      {/* Logo */}
      <div className="flex items-center gap-3 px-4 py-5 border-b border-gray-200 dark:border-gray-800">
        <div className="flex-shrink-0 w-9 h-9 rounded-lg bg-gov-700 flex items-center justify-center">
          <Building2 className="w-5 h-5 text-white" />
        </div>
        <AnimatePresence>
          {(sidebarOpen || mobile) && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <p className="font-bold text-gray-900 dark:text-white text-sm">GovGrants</p>
              <p className="text-xs text-gray-500">Monitoring System</p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto py-4 px-2 space-y-0.5 scrollbar-hide">
        {uniqueNav.map((item) => {
          const active = pathname === item.href || pathname.startsWith(item.href.split('?')[0] + '/');
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => mobile && setMobileSidebarOpen(false)}
              className={cn(
                'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all',
                active
                  ? 'bg-gov-50 text-gov-700 dark:bg-gov-950 dark:text-gov-300'
                  : 'text-gray-600 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-gray-800',
              )}
            >
              <item.icon className={cn('flex-shrink-0 w-5 h-5', active ? 'text-gov-600' : '')} />
              <AnimatePresence>
                {(sidebarOpen || mobile) && (
                  <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                    {item.label}
                  </motion.span>
                )}
              </AnimatePresence>
            </Link>
          );
        })}
      </nav>

      {/* User */}
      {user && (
        <div className="p-3 border-t border-gray-200 dark:border-gray-800">
          <div className={cn('flex items-center gap-3', !sidebarOpen && !mobile && 'justify-center')}>
            <div className="flex-shrink-0 w-9 h-9 rounded-full bg-gov-600 flex items-center justify-center text-white text-sm font-semibold">
              {getInitials(user.firstName, user.lastName)}
            </div>
            <AnimatePresence>
              {(sidebarOpen || mobile) && (
                <motion.div className="flex-1 min-w-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                  <p className="text-sm font-medium text-gray-900 dark:text-white truncate">
                    {user.firstName} {user.lastName}
                  </p>
                  <p className="text-xs text-gray-500 truncate">{user.email}</p>
                </motion.div>
              )}
            </AnimatePresence>
            {(sidebarOpen || mobile) && (
              <button onClick={() => logout()} className="p-1.5 rounded-md text-gray-400 hover:text-red-500 hover:bg-red-50 transition-colors">
                <LogOut className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="flex h-screen overflow-hidden bg-gray-50 dark:bg-gray-900">
      {/* Desktop sidebar */}
      <div className="hidden lg:block flex-shrink-0">
        <Sidebar />
      </div>

      {/* Mobile sidebar overlay */}
      <AnimatePresence>
        {mobileSidebarOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="fixed inset-0 z-40 bg-black/50 lg:hidden"
              onClick={() => setMobileSidebarOpen(false)}
            />
            <motion.div
              initial={{ x: -280 }} animate={{ x: 0 }} exit={{ x: -280 }}
              className="fixed inset-y-0 left-0 z-50 lg:hidden"
            >
              <Sidebar mobile />
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top navbar */}
        <header className="flex-shrink-0 flex items-center justify-between px-4 h-16 bg-white dark:bg-gray-950 border-b border-gray-200 dark:border-gray-800">
          <div className="flex items-center gap-3">
            <button
              onClick={() => { setSidebarOpen((o) => !o); setMobileSidebarOpen((o) => !o); }}
              className="p-2 rounded-lg text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="hidden md:block">
              <h1 className="text-base font-semibold text-gray-900 dark:text-white capitalize">
                {pathname.split('/')[1] || 'Dashboard'}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              className="p-2 rounded-lg text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800"
            >
              {theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
            </button>

            <NotificationsDropdown />

            <Link href="/settings" className="flex items-center gap-2 px-3 py-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800">
              <div className="w-8 h-8 rounded-full bg-gov-600 flex items-center justify-center text-white text-xs font-semibold">
                {user ? getInitials(user.firstName, user.lastName) : '?'}
              </div>
              <span className="hidden md:block text-sm font-medium text-gray-700 dark:text-gray-300">
                {user?.firstName}
              </span>
            </Link>
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-y-auto p-6">
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }}>
            {children}
          </motion.div>
        </main>
      </div>
    </div>
  );
}
