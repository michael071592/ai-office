'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Sun,
  Bot,
  KanbanSquare,
  FolderKanban,
  Inbox,
  ShieldCheck,
  Brain,
  Users,
  Calendar,
  Zap,
  Coins,
  ScrollText,
  Settings,
  PanelRightOpen,
  PanelRightClose,
  LogOut,
} from 'lucide-react';
import { NAV_MODULES } from '@atrium/shared';
import { useT } from '@/lib/i18n';
import { useShell } from './shell-context';
import { LogoMark } from '@/components/ui/logo-mark';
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

export function Sidebar() {
  const pathname = usePathname();
  const t = useT();
  const router = useRouter();
  const { workspace, user, rightPanelOpen, setRightPanelOpen } = useShell();

  const mainKeys = new Set(['today', 'tasks', 'projects', 'agents', 'inbox', 'approvals']);
  const mainItems = NAV_MODULES.filter((m) => mainKeys.has(m.key));
  const secondaryItems = NAV_MODULES.filter((m) => !mainKeys.has(m.key));

  async function signOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push('/login');
    router.refresh();
  }

  return (
    <aside className="hidden md:flex md:w-64 lg:w-72 shrink-0 flex-col border-r border-border bg-bg-elev/60 h-screen sticky top-0">
      <div className="h-16 px-4 flex items-center justify-between border-b border-border">
        <Link href="/app" className="flex items-center gap-3 min-w-0">
          <LogoMark size={34} />
          <div className="min-w-0">
            <div className="text-sm font-semibold text-text leading-tight">Atrium</div>
            <div className="text-[11px] text-text-muted truncate">{workspace.name}</div>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setRightPanelOpen(!rightPanelOpen)}
          className="p-2 rounded-md text-text-muted hover:text-text hover:bg-bg-hover transition-colors"
          title={rightPanelOpen ? 'Hide panel' : 'Show panel'}
          aria-label={rightPanelOpen ? 'Hide panel' : 'Show panel'}
        >
          {rightPanelOpen ? (
            <PanelRightClose className="w-4 h-4" />
          ) : (
            <PanelRightOpen className="w-4 h-4" />
          )}
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto panel-scroll px-3 py-4">
        <div className="mb-2 px-2 text-[11px] font-medium uppercase tracking-wider text-text-faint">
          {t('nav.main')}
        </div>
        <ul className="space-y-0.5">
          {mainItems.map((item) => (
            <NavItem
              key={item.key}
              href={item.href}
              label={t(`nav.${item.key}`)}
              icon={ICONS[item.icon] ?? FolderKanban}
              active={pathname === item.href || pathname.startsWith(item.href + '/')}
              phase={item.phase}
            />
          ))}
        </ul>

        <div className="mt-6 mb-2 px-2 text-[11px] font-medium uppercase tracking-wider text-text-faint">
          {t('nav.secondary')}
        </div>
        <ul className="space-y-0.5">
          {secondaryItems.map((item) => (
            <NavItem
              key={item.key}
              href={item.href}
              label={t(`nav.${item.key}`)}
              icon={ICONS[item.icon] ?? FolderKanban}
              active={pathname === item.href || pathname.startsWith(item.href + '/')}
              phase={item.phase}
            />
          ))}
        </ul>
      </nav>

      <div className="border-t border-border p-3">
        <div className="flex items-center gap-3 px-2 py-2 rounded-lg">
          <div className="h-8 w-8 rounded-full bg-primary/15 text-primary flex items-center justify-center text-xs font-semibold shrink-0">
            {(user.displayName || user.email || 'U').slice(0, 1).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-sm text-text truncate">{user.displayName}</div>
            <div className="text-[11px] text-text-muted truncate">{user.email}</div>
          </div>
          <button
            type="button"
            onClick={signOut}
            className="p-2 rounded-md text-text-muted hover:text-danger hover:bg-bg-hover transition-colors"
            title={t('auth.signOut')}
            aria-label={t('auth.signOut')}
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </aside>
  );
}

function NavItem({
  href,
  label,
  icon: Icon,
  active,
  phase,
}: {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  active: boolean;
  phase: number;
}) {
  return (
    <li>
      <Link
        href={href}
        className={`group flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors ${
          active
            ? 'bg-primary/12 text-primary'
            : 'text-text-muted hover:text-text hover:bg-bg-hover'
        }`}
      >
        <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-primary' : 'text-text-faint group-hover:text-text-muted'}`} />
        <span className="truncate flex-1">{label}</span>
        {phase > 0 && (
          <span
            className={`text-[10px] px-1.5 py-0.5 rounded-full border ${
              active
                ? 'border-primary/30 text-primary/80'
                : 'border-border text-text-faint'
            }`}
          >
            {phase === 0 ? '' : `Ph${phase}`}
          </span>
        )}
      </Link>
    </li>
  );
}
