import type { Metadata } from 'next';
import {
  Bricolage_Grotesque,
  DM_Mono,
  DM_Sans,
  JetBrains_Mono,
  Space_Grotesk,
  Wix_Madefor_Display,
  Wix_Madefor_Text,
} from 'next/font/google';
import './globals.css';

const wixDisplay = Wix_Madefor_Display({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-display',
});

const wixText = Wix_Madefor_Text({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-body',
});

const spaceGrotesk = Space_Grotesk({
  subsets: ['latin'],
  weight: ['400', '500', '700'],
  variable: '--font-pitch-sans',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500'],
  variable: '--font-pitch-mono',
});

const bricolage = Bricolage_Grotesque({
  subsets: ['latin'],
  weight: ['600', '700', '800'],
  variable: '--font-mat-display',
});

const dmSans = DM_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '700'],
  variable: '--font-mat-body',
});

const dmMono = DM_Mono({
  subsets: ['latin'],
  weight: ['400', '500'],
  variable: '--font-mat-mono',
});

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
    <html
      lang="en"
      className={`${wixDisplay.variable} ${wixText.variable} ${spaceGrotesk.variable} ${jetbrainsMono.variable} ${bricolage.variable} ${dmSans.variable} ${dmMono.variable}`}
    >
      <body>{children}</body>
    </html>
  );
}
