import Link from "next/link";
import Logo from "@/components/Logo";
import Guardian from "@/components/guardian";

export const metadata = {
  title: "Submission Guardian | HackTrack",
  description: "Check your hackathon submission against event rules before the deadline.",
};

export default function CheckPage() {
  return (
    <main className="min-h-screen bg-[#ffedd5] text-[#1b3a47]">
      <div className="mx-auto max-w-4xl px-4 pb-16 sm:px-8">
        <nav className="flex items-center justify-between gap-2 py-6 sm:py-8">
          <Link href="/">
            <Logo />
          </Link>
          <Link
            href="/discover"
            className="rounded-xl border border-[#eac8aa] bg-white px-4 py-3 text-sm font-bold"
          >
            Discover
          </Link>
        </nav>
        <Guardian />
      </div>
    </main>
  );
}
