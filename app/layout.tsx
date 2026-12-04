import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Phone Commander — Trung Tâm Điều Phối Thiết Bị AI",
  description: "Hệ thống điều phối và điều khiển đồng thời nhiều thiết bị Android & iOS bằng AI",
  // Installable operator app (Agent + console). /remote overrides this with the customer app.
  manifest: "/agent-manifest",
  appleWebApp: { capable: true, title: "PC Agent", statusBarStyle: "black-translucent" },
  icons: { apple: "/remote/app-icon?size=192" },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi" className="h-full antialiased">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-full flex flex-col bg-[#05070b] text-slate-100">
        {children}
      </body>
    </html>
  );
}
