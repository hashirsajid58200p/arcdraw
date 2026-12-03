import type { Metadata } from "next";
import { Caveat, JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import { AnimateUIProvider } from "@animate-ui/react/provider";
import { BRAND } from "@unamed/shared";
import { ProfileOnboardingModal } from "@/components/profile/ProfileOnboardingModal";
import { ThemeHydrator } from "@/components/ui/ThemeHydrator";
import "./globals.css";

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans-display",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

const caveat = Caveat({
  subsets: ["latin"],
  variable: "--font-caveat",
  display: "swap",
});

const THEME_INIT_SCRIPT = `(function(){try{var k=${JSON.stringify(BRAND.themeStorageKey)};var t=localStorage.getItem(k);var th=(t==="dark"||t==="light")?t:${JSON.stringify(BRAND.defaultTheme)};var d=document.documentElement;d.classList.toggle("dark",th==="dark");d.setAttribute("data-theme",th);d.style.colorScheme=th;}catch(e){}})();`;

export const metadata: Metadata = {
  metadataBase: new URL("https://arcdraw.app"),
  title: `${BRAND.name} — ${BRAND.tagline}`,
  description: BRAND.description,
  openGraph: {
    title: `${BRAND.name} — ${BRAND.tagline}`,
    description: BRAND.description,
    type: "website",
    images: [
      {
        url: "/og-portfolio-cover.png",
        width: 1200,
        height: 630,
        alt: `${BRAND.name} Studio Preview`,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: `${BRAND.name} — ${BRAND.tagline}`,
    description: BRAND.description,
    images: ["/og-portfolio-cover.png"],
  },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/favicon-32x32.png", type: "image/png", sizes: "32x32" },
      { url: "/favicon-16x16.png", type: "image/png", sizes: "16x16" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${plusJakartaSans.variable} ${jetbrainsMono.variable} ${caveat.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-screen antialiased">
        <ThemeHydrator />
        <AnimateUIProvider reducedMotion="user">
          {children}
          <ProfileOnboardingModal />
        </AnimateUIProvider>
      </body>
    </html>
  );
}
