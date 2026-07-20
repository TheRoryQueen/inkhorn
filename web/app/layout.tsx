import type { Metadata } from "next";
import { Literata, Spline_Sans_Mono } from "next/font/google";
import "./globals.css";

/* The faces bound to the tokens file (app/tokens.css). Swapping the
   MARGINALIA faces in means changing these two imports only. */
const literata = Literata({
  variable: "--font-literata",
  subsets: ["latin"],
  style: ["normal", "italic"],
});

const splineMono = Spline_Sans_Mono({
  variable: "--font-spline-mono",
  subsets: ["latin"],
});

const description =
  "Paste any English text and see every word color-coded by its language of origin — Old English, Norse, French, Latin, Greek.";

export const metadata: Metadata = {
  title: "Inkhorn — Etymological X-Ray",
  description,
  openGraph: {
    title: "Inkhorn — Etymological X-Ray",
    description,
    type: "website",
    images: [{ url: "/og.png", width: 1200, height: 630 }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Inkhorn — Etymological X-Ray",
    description,
    images: ["/og.png"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${literata.variable} ${splineMono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
