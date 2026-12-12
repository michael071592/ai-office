'use client';

import { useT } from '@/lib/i18n';
import { useShell } from './shell-context';
import { X, Keyboard, Info } from 'lucide-react';

export function RightPanel() {
  const t = useT();
  const { rightPanelOpen, setRightPanelOpen, rightPanelContent } = useShell();

  return (
    <>
      {/* Desktop */}
      <aside
        className={`hidden lg:flex flex-col border-l border-border bg-bg-elev/40 shrink-0 transition-all duration-200 ${
          rightPanelOpen ? 'w-80 xl:w-96' : 'w-0 overflow-hidden border-l-0'
        }`}
      >
        {rightPanelOpen && (
          <div className="h-full overflow-y-auto panel-scroll p-4 space-y-4">
            {rightPanelContent ?? <DefaultRightPanelContent />}
          </div>
        )}
      </aside>

      {/* Mobile overlay */}
      {rightPanelOpen && (
        <div className="lg:hidden fixed inset-0 z-30 md:left-64">
          <button
            type="button"
            aria-label={t('common.close')}
            className="absolute inset-0 bg-black/30"
            onClick={() => setRightPanelOpen(false)}
          />
          <div className="absolute top-0 right-0 bottom-16 md:bottom-0 w-[min(22rem,calc(100vw-2rem))] bg-bg-elev border-l border-border shadow-xl overflow-y-auto panel-scroll p-4 space-y-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium text-text">{t('common.more')}</span>
              <button
                type="button"
                onClick={() => setRightPanelOpen(false)}
                className="p-1.5 rounded-md text-text-muted hover:text-text hover:bg-bg-hover"
                aria-label={t('common.close')}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {rightPanelContent ?? <DefaultRightPanelContent />}
          </div>
        </div>
      )}
    </>
  );
}

function DefaultRightPanelContent() {
  const t = useT();
  const { workspace, user } = useShell();

  return (
    <>
      <section className="rounded-xl border border-border bg-bg-elev p-4">
        <div className="flex items-center gap-2 mb-3">
          <Info className="w-4 h-4 text-primary" />
          <h2 className="text-sm font-medium text-text">{t('common.workspace')}</h2>
        </div>
        <div className="space-y-2 text-sm">
          <div>
            <div className="text-text-faint text-xs">{t('common.name')}</div>
            <div className="text-text">{workspace.name}</div>
          </div>
          <div>
            <div className="text-text-faint text-xs">ID</div>
            <div className="text-text-muted font-mono text-[11px] break-all">{workspace.id}</div>
          </div>
          <div>
            <div className="text-text-faint text-xs">{t('common.profile')}</div>
            <div className="text-text">{user.displayName}</div>
            <div className="text-text-muted text-xs">{user.email}</div>
          </div>
        </div>
      </section>

      <section className="rounded-xl border border-border bg-bg-elev p-4">
        <div className="flex items-center gap-2 mb-3">
          <Keyboard className="w-4 h-4 text-primary" />
          <h2 className="text-sm font-medium text-text">⌘K</h2>
        </div>
        <p className="text-xs text-text-muted leading-relaxed">
          {t('commandPalette.hint')}
        </p>
      </section>

      <section className="rounded-xl border border-primary/20 bg-primary/5 p-4">
        <p className="text-xs font-medium text-primary mb-1">Phase 0 — Фундамент</p>
        <p className="text-xs text-text-muted leading-relaxed">
          {t('common.comingInPhaseHint')}
        </p>
      </section>
    </>
  );
}
