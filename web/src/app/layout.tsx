import type { Metadata } from "next";
import { Instrument_Serif, Inter, Noto_Sans_JP } from "next/font/google";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages } from "next-intl/server";
import { SwRegister } from "@/components/pwa/sw-register";
import "./globals.css";

const instrument = Instrument_Serif({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-instrument",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const notoJp = Noto_Sans_JP({
  subsets: ["latin"],
  variable: "--font-noto-jp",
  display: "swap",
});

export const metadata: Metadata = {
  // Tanpa ini Next menebak dari header request; tautan absolut (OG, manifest)
  // bisa salah di balik proxy. Diisi NEXT_PUBLIC_APP_URL saat deploy.
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"),
  title: {
    default: "Altair's Workspace",
    template: "%s · Altair's Workspace",
  },
  description: "Workspace pribadi untuk hidup yang seimbang.",
  robots: { index: false, follow: false, nocache: true },
  manifest: "/manifest.webmanifest",
  icons: { icon: "/icon.svg", apple: "/icon.svg" },
};

export const viewport = {
  themeColor: "#0b0b0c",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover" as const,
};

// Dijalankan sebelum paint: membaca preferensi dari cookie (sumber yang sama
// dengan yang dibaca server), baru localStorage, baru preferensi sistem.
// Urutan ini mencegah kedipan saat cookie dan localStorage sempat berbeda.
const themeInit = `(function(){try{
  function cookie(name){
    var m=document.cookie.match(new RegExp("(?:^|; )"+name+"=([^;]*)"));
    return m?decodeURIComponent(m[1]):null;
  }
  var m=cookie("altair-mode")||localStorage.getItem("altair-mode");
  if(m!=="dark"&&m!=="light"){m=matchMedia("(prefers-color-scheme: light)").matches?"light":"dark";}
  document.documentElement.dataset.mode=m;
  var t=cookie("altair-taste")||localStorage.getItem("altair-taste")||"noir";
  document.documentElement.dataset.taste=t;
}catch(e){document.documentElement.dataset.mode="dark";document.documentElement.dataset.taste="noir";}})();`;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  const messages = await getMessages();
  return (
    <html
      lang={locale}
      data-mode="dark"
      data-taste="noir"
      className={`${instrument.variable} ${inter.variable} ${notoJp.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInit }} />
      </head>
      <body>
        <NextIntlClientProvider locale={locale} messages={messages}>
          {children}
          <SwRegister />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
