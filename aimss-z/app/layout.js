import { Inter, Roboto } from 'next/font/google';
import "./globals.css";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Providers } from './providers';

const inter = Inter({ subsets: ["latin"], variable: "--font-primary" });
const roboto = Roboto({ weight: ["400", "700"], subsets: ["latin"], variable: "--font-heading" });

export const metadata = {
  title: "AIMSS@Z | Zahira National School Hambantota",
  description: "Association for Improvement of Mathematics and Science Streams at Zahira National School Hambantota.",
  metadataBase: new URL('https://zahirascienceunion.org'),
  manifest: '/manifest.json',
  icons: {
    icon: '/images/aims.jpg',
    apple: '/images/aims.jpg',
  },
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#0f766e',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        <link rel="manifest" href="/manifest.json" />
        <meta name="theme-color" content="#0f766e" />
        <link rel="apple-touch-icon" href="/images/aims.jpg" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
      </head>
      <body className={`${inter.variable} ${roboto.variable}`}>
        <Providers>
          <Header />
          <main style={{ minHeight: '80vh' }}>
            {children}
          </main>
          <Footer />
        </Providers>
      </body>
    </html>
  );
}
