'use client';

import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import type { CurrentWorkspace } from '@/lib/workspace';

export type ShellUser = {
  id: string;
  email: string;
  displayName: string;
  avatarUrl: string | null;
};

type ShellContextValue = {
  workspace: CurrentWorkspace;
  user: ShellUser;
  rightPanelOpen: boolean;
  setRightPanelOpen: (open: boolean) => void;
  rightPanelContent: React.ReactNode | null;
  setRightPanelContent: (node: React.ReactNode | null) => void;
  mobileNavOpen: boolean;
  setMobileNavOpen: (open: boolean) => void;
  commandPaletteOpen: boolean;
  setCommandPaletteOpen: (open: boolean) => void;
};

const ShellContext = createContext<ShellContextValue | null>(null);

export function ShellProvider({
  workspace,
  user,
  children,
}: {
  workspace: CurrentWorkspace;
  user: ShellUser;
  children: React.ReactNode;
}) {
  const [rightPanelOpen, setRightPanelOpen] = useState(false);
  const [rightPanelContent, setRightPanelContent] = useState<React.ReactNode | null>(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);

  // Open right panel by default on desktop.
  useEffect(() => {
    if (window.innerWidth >= 1024) {
      setRightPanelOpen(true);
    }
  }, []);

  const value = useMemo(
    () => ({
      workspace,
      user,
      rightPanelOpen,
      setRightPanelOpen,
      rightPanelContent,
      setRightPanelContent,
      mobileNavOpen,
      setMobileNavOpen,
      commandPaletteOpen,
      setCommandPaletteOpen,
    }),
    [workspace, user, rightPanelOpen, rightPanelContent, mobileNavOpen, commandPaletteOpen],
  );

  return <ShellContext.Provider value={value}>{children}</ShellContext.Provider>;
}

export function useShell() {
  const ctx = useContext(ShellContext);
  if (!ctx) throw new Error('useShell must be used within ShellProvider');
  return ctx;
}
