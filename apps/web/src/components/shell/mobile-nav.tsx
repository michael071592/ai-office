'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import {
  Sun,
  KanbanSquare,
  FolderKanban,
  ScrollText,
  Menu,
  X,
  Bot,
  Inbox,
  ShieldCheck,
  Brain,
  Users,
  Calendar,
  Zap,
  Coins,
  Settings,
  LogOut,
} from 'lucide-react';
import { NAV_MODULES } from '@atrium/shared';
import { useT } from '@/lib/i18n';
import { useShell } from './shell-context';
import { createClient } from '@/lib/supabase/client';
import { useRouter } from 'next/navigation';

const ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  sun: Sun,
  bot: Bot,
  kanban: KanbanSquare,
  folder: FolderKanban,
  inbox: Inbox,
  'shield-check': ShieldCheck,
  brain: Brain,
  users: Users,
  calendar: Calendar,
  zap: Zap,
  coins: Coins,
  'scroll-text': ScrollText,
  settings: Settings,
};

const PRIMARY_MOBILE_KEYS = ['today', 'tasks', 'projects', 'journal'] as const;

export function MobileNav() {
  const pathname = usePathname();
  const t = useT();
  const router = useRouter();
  const { user, workspace } = useShell();
  const [moreOpen, setMoreOpen] = useState(false);

  const primary = NAV_MODULES.filter((m) => (PRIMARY_MOBILE_KEYS as readonly string[]).includes(m.key));
  const rest = NAV_MODULES.filter((m) => !(PRIMARY_MOBILE_KEYS as readonly string[]).includes(m.key));

  async function signOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    setMoreOpen(false);
    router.push('/login');
    router.refresh();
  }

  return (
    <>
      {/* Bottom bar */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-border bg-bg-elev/95 backdrop-blur supports-[backdrop-filter]:bg-bg-elev/85">
        <div className="grid grid-cols-5 h-16">
          {primary.map((item) => {
            const Icon = ICONS[item.icon] ?? FolderKanban;
            const active = pathname === item.href || pathname.startsWith(item.href + '/');
            return (
              <Link
                key={item.key}
                href={item.href}
                className={`flex flex-col items-center justify-center gap-1 text-[11px] ${
                  active ? 'text-primary' : 'text-text-muted'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="truncate max-w-[72px]">{t(`nav.${item.key}`)}</span>
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            className={`flex flex-col items-center justify-center gap-1 text-[11px] ${
              moreOpen ? 'text-primary' : 'text-text-muted'
            }`}
          >
            <Menu className="w-5 h-5" />
            <span>{t('common.more')}</span>
          </button>
        </div>
      </nav>

      {/* More sheet */}
      {moreOpen && (
        <div className="md:hidden fixed inset-0 z-50">
          <button
            type="button"
            aria-label={t('common.close')}
            className="absolute inset-0 bg-black/50"
            onClick={() => setMoreOpen(false)}
          />
          <div className="absolute bottom-0 inset-x-0 rounded-t-2xl border-t border-border bg-bg-elev max-h-[80vh] overflow-y-auto panel-scroll">
            <div className="flex items-center justify-between px-4 py-3 border-b border-border">
              <div>
                <div className="text-sm font-semibold text-text">{workspace.name}</div>
                <div className="text-xs text-text-muted">{user.email}</div>
              </div>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                className="p-2 rounded-md text-text-muted hover:text-text hover:bg-bg-hover"
                aria-label={t('common.close')}
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-3 space-y-1">
              {rest.map((item) => {
                const Icon = ICONS[item.icon] ?? FolderKanban;
                const active = pathname === item.href || pathname.startsWith(item.href + '/');
                return (
                  <Link
                    key={item.key}
                    href={item.href}
                    onClick={() => setMoreOpen(false)}
                    className={`flex items-center gap-3 rounded-lg px-3 py-3 text-sm ${
                      active
                        ? 'bg-primary/12 text-primary'
                        : 'text-text-muted hover:text-text hover:bg-bg-hover'
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                    <span className="flex-1">{t(`nav.${item.key}`)}</span>
                    {item.phase > 0 && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded-full border border-border text-text-faint">
                        Ph{item.phase}
                      </span>
                    )}
                  </Link>
                );
              })}
              <button
                type="button"
                onClick={signOut}
                className="w-full flex items-center gap-3 rounded-lg px-3 py-3 text-sm text-danger hover:bg-bg-hover"
              >
                <LogOut className="w-5 h-5" />
                <span>{t('auth.signOut')}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
