import './globals.css';
import type { Metadata } from 'next';
import { Shell } from '@/components/site-shell';
import { MissionLoader } from '@/components/mission-loader';
import { StudentPresenceTracker } from '@/components/student-presence-tracker';

export const metadata: Metadata = {
  title: 'MISSION UNIFORM | आपकी वर्दी, आपका सपना।',
  description:
    'Government job preparation, study management, mock tests and fitness tracking in Hindi, English and Odia.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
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