import './globals.css';
import type { Metadata } from 'next';
import { Shell } from '@/components/site-shell';
import { MissionLoader } from '@/components/mission-loader';
import { StudentPresenceTracker } from '@/components/student-presence-tracker';

export const metadata: Metadata = {
  title: 'MISSION UNIFORM | Odisha Exam Preparation',
  applicationName: 'MISSION UNIFORM',
  description: 'Odisha Police and government exam preparation in Hindi, Odia and English.',
  manifest: '/manifest.webmanifest',
  icons: { icon: '/logo.svg', shortcut: '/logo.svg', apple: '/logo.svg' },
  appleWebApp: { capable: true, statusBarStyle: 'black-translucent', title: 'MISSION UNIFORM' },
  formatDetection: { telephone: false },
};

export const viewport = {
  themeColor: '#08172f',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <MissionLoader />
        <StudentPresenceTracker />
        <Shell>{children}</Shell>
      </body>
    </html>
  );
}
