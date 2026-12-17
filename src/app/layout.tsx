import type { Metadata } from 'next';
import '@fontsource-variable/wix-madefor-display';
import '@fontsource-variable/wix-madefor-text';
import '@fontsource-variable/space-grotesk';
import '@fontsource-variable/jetbrains-mono';
import '@fontsource-variable/bricolage-grotesque';
import '@fontsource-variable/dm-sans';
import '@fontsource/dm-mono/400.css';
import '@fontsource/dm-mono/500.css';
import './globals.css';

export const metadata: Metadata = {
  title: 'ClauseMesh — Zero-Chunking Cross-Corpus Contradiction & Omission Auditor',
  description:
    'Audit entire contract data rooms, disclosures, and compliance packs in one SubQ Savant 4M-token call via /v1/files with strict SubQ Snap clause verification.',
  icons: {
    icon: '/icon.svg',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
