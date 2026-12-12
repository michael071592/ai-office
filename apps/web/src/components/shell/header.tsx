'use client';

import { usePathname } from 'next/navigation';
import { Search, PanelRightOpen, PanelRightClose } from 'lucide-react';
import { NAV_MODULES } from '@atrium/shared';
import { useT } from '@/lib/i18n';
import { useShell } from './shell-context';
import { LogoMark } from '@/components/ui/logo-mark';

export function Header() {
  const pathname = usePathname();
  const t = useT();
  const { workspace, setCommandPaletteOpen, rightPanelOpen, setRightPanelOpen } = useShell();

  const current = NAV_MODULES.find(
    (m) => pathname === m.href || pathname.startsWith(m.href + '/'),
  );
  const title = current ? t(`nav.${current.key}`) : t('common.appName');

  return (
    <header className="h-14 md:h-16 shrink-0 border-b border-border bg-bg/80 backdrop-blur supports-[backdrop-filter]:bg-bg/70 flex items-center justify-between px-4 md:px-6 gap-3">
      <div className="flex items-center gap-3 min-w-0">
        <div className="md:hidden">
          <LogoMark size={28} />
        </div>
        <div className="min-w-0">
          <div className="md:hidden text-[11px] text-text-muted truncate leading-tight">
            {workspace.name}
          </div>
          <h1 className="text-sm md:text-base font-semibold text-text truncate">{title}</h1>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setCommandPaletteOpen(true)}
          className="flex items-center gap-2 rounded-lg border border-border bg-bg-elev px-2.5 md:px-3 py-1.5 text-sm text-text-muted hover:text-text hover:border-border-strong transition-colors"
        >
          <Search className="w-4 h-4" />
          <span className="hidden sm:inline text-xs">{t('common.search')}</span>
          <kbd className="hidden sm:inline text-[10px] px-1.5 py-0.5 rounded border border-border bg-bg text-text-faint font-mono">
            ⌘K
          </kbd>
        </button>
        <button
          type="button"
          onClick={() => setRightPanelOpen(!rightPanelOpen)}
          className="md:hidden p-2 rounded-lg border border-border bg-bg-elev text-text-muted hover:text-text"
          aria-label={rightPanelOpen ? 'Hide panel' : 'Show panel'}
        >
          {rightPanelOpen ? (
            <PanelRightClose className="w-4 h-4" />
          ) : (
            <PanelRightOpen className="w-4 h-4" />
          )}
        </button>
      </div>
    </header>
  );
}
