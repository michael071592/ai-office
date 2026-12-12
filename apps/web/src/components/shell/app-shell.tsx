'use client';

import React from 'react';
import { ShellProvider, type ShellUser } from './shell-context';
import type { CurrentWorkspace } from '@/lib/workspace';
import { Sidebar } from './sidebar';
import { Header } from './header';
import { RightPanel } from './right-panel';
import { MobileNav } from './mobile-nav';
import { CommandPalette } from './command-palette';

export function AppShell({
  workspace,
  user,
  children,
}: {
  workspace: CurrentWorkspace;
  user: ShellUser;
  children: React.ReactNode;
}) {
  return (
    <ShellProvider workspace={workspace} user={user}>
      <div className="min-h-screen bg-bg text-text">
        <div className="flex min-h-screen">
          <Sidebar />
          <div className="flex-1 min-w-0 flex flex-col">
            <Header />
            <div className="flex-1 flex min-h-0 overflow-hidden">
              <main className="flex-1 min-w-0 overflow-y-auto panel-scroll">
                <div className="p-4 md:p-6 pb-24 md:pb-6">
                  {children}
                </div>
              </main>
              <RightPanel />
            </div>
          </div>
        </div>
        <MobileNav />
        <CommandPalette />
      </div>
    </ShellProvider>
  );
}
