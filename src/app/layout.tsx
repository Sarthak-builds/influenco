import "./globals.css";
export const metadata = { title: "CollabDesk" };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="mx-auto max-w-3xl p-6 font-sans">{children}</body>
    </html>
  );
}
