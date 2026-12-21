import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageBanner } from "@/components/page-banner";
import Logo from "@/components/Logo";
import { PassportCard } from "@/components/passport-card";

export const metadata: Metadata = {
  title: "Hackathon Passport",
  robots: { index: false, follow: false, noarchive: true },
  referrer: "no-referrer",
};

export default async function PassportPage({ params }: { params: Promise<{ share: string }> }) {
  const { share } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(share)) notFound();
  const result = await fetch(
    (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000") + "/api/public/passport/" + share,
    { cache: "no-store" },
  );
  if (result.status === 404) notFound();
  if (!result.ok) throw Error("Passport unavailable");
  const entry = await result.json();
  return (
    <main className="mx-auto max-w-3xl space-y-6 px-4 py-8 sm:py-14">
      <nav className="flex flex-wrap items-center justify-between gap-4">
        <Link href="/">
          <Logo />
        </Link>
      </nav>
      <PageBanner title="Hackathon Passport" scene="medal" />
      <PassportCard entry={entry} />
      <p className="text-center text-sm text-[#516875]">
        Published{" "}
        {new Date(entry.published_at).toLocaleDateString("en-US", { dateStyle: "long", timeZone: "UTC" })} ·
        Only the case study selected by its author is shared here.
      </p>
    </main>
  );
}
