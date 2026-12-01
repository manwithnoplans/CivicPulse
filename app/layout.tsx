import type { Metadata } from 'next';
import 'leaflet/dist/leaflet.css';
import './globals.css';
export const metadata: Metadata = {
    title: 'CivicPulse — Know before you go',
    description: 'Community hazard intelligence for Nagpur',
};
export default function RootLayout({ children }: Readonly<{
    children: React.ReactNode;
}>) {
    return <html lang="en">
      <body>{children}</body>
    </html>;
}
