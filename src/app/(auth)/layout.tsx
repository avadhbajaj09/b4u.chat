import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";

// Shared metadata for auth pages (login / signup / forgot-password).
// None of these should be indexed — they'd compete with the marketing
// landing in SERPs and offer nothing to a searcher who hasn't already
// signed up. Each page still gets its own <title> via its own
// metadata.title override below the route group layout.
export const metadata: Metadata = {
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: {
      index: false,
      follow: false,
      noimageindex: true,
    },
  },
};

export default function AuthLayout({ children }: { children: ReactNode }) {
  if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return children;
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-6">
      <section className="max-w-md rounded-xl border bg-card p-6">
        <h1 className="text-xl font-semibold">Account access is unavailable</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Sign-in, registration, and password reset will be available after the workspace is configured.
        </p>
        <Link href="/" className="mt-5 inline-block text-sm font-medium text-primary underline">
          Back to b4u.chat
        </Link>
      </section>
    </main>
  );
}
