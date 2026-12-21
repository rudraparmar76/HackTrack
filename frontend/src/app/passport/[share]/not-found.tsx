import Link from "next/link";

export default function Unavailable() {
  return (
    <main className="mx-auto max-w-xl space-y-4 px-5 py-24 text-center">
      <h1 className="font-display text-3xl">Passport entry unavailable</h1>
      <p>This link is invalid or the author has stopped sharing this case study.</p>
      <Link href="/" className="inline-block font-bold underline underline-offset-4">
        Go to HackTrack
      </Link>
    </main>
  );
}
