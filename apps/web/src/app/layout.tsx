import type { Metadata } from 'next';
import './globals.css';
import { AppProviders } from '@/components/providers/app-providers';
import { getLocale } from '@/lib/i18n/server';

export const metadata: Metadata = {
  title: {
    default: 'Atrium',
    template: '%s · Atrium',
  },
  description: 'Личный онлайн-офис для ИИ-агентов / Personal AI agent office',
  icons: {
    icon: '/icon.svg',
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const locale = await getLocale();

  return (
    <html lang={locale} className="dark" suppressHydrationWarning>
      <body className="min-h-screen bg-bg text-text antialiased">
        <AppProviders locale={locale}>{children}</AppProviders>
      </body>
    </html>
  );
}
