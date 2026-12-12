import "./globals.css";
import Link from "next/link";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import { buttonClass, Container } from "../components/ui";

export const metadata = {
  title: "CollabDesk: find and price Instagram creators",
  description: "Describe your product. Get a ranked, priced list of Instagram creators you can book.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable}`}>
      <body className="min-h-screen font-sans">
        <header className="sticky top-0 z-10 border-b border-line bg-bg/80 backdrop-blur">
          <Container className="flex h-14 items-center justify-between">
            <Link href="/" className="font-semibold tracking-tight">CollabDesk</Link>
            <nav className="flex items-center gap-1 text-sm">
              <Link href="/creators" className={buttonClass("ghost", "sm")}>For creators</Link>
              <Link href="/find" className={buttonClass("primary", "sm")}>Find creators</Link>
            </nav>
          </Container>
        </header>
        {children}
        <footer className="mt-24 border-t border-line py-8 text-sm text-muted">
          <Container className="flex flex-wrap items-center justify-between gap-4">
            <span>CollabDesk. Prices are estimates, not quotes.</span>
            <span className="flex gap-4">
              <Link href="/creators" className="hover:text-fg">Join the waitlist</Link>
              <Link href="/remove" className="hover:text-fg">Remove a profile</Link>
            </span>
          </Container>
        </footer>
      </body>
    </html>
  );
}
