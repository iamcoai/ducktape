import type { ReactNode } from 'react';
import { Space_Grotesk, JetBrains_Mono } from 'next/font/google';

const display = Space_Grotesk({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-onboard-display',
});

const mono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '700'],
  variable: '--font-onboard-mono',
});

export default function OnboardLayout({ children }: { children: ReactNode }) {
  return (
    <div className={`${display.variable} ${mono.variable} onboard-root`}>
      {children}
    </div>
  );
}
