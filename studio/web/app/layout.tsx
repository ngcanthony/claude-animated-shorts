import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { auth, signOut } from "@/auth";
import "./globals.css";

export const metadata: Metadata = {
  title: "Reel Studio",
  description: "Turn an idea into a finished Gym Day reel.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  const email = session?.user?.email;
  return (
    <html lang="en">
      <body>
        <header className="topbar">
          <Link href="/" className="brand">
            Reel Studio
          </Link>
          {email ? (
            <form
              action={async () => {
                "use server";
                await signOut({ redirectTo: "/signin" });
              }}
              className="who"
            >
              <span className="muted small">{email}</span>
              <button type="submit" className="btn-link">
                Sign out
              </button>
            </form>
          ) : null}
        </header>
        <main className="container">{children}</main>
      </body>
    </html>
  );
}
