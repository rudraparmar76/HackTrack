import Link from "next/link";
import { UserX, Home, Search, Heart } from "lucide-react";

export default function ProfileNotFound() {
  return (
    <div
      className="min-h-screen flex flex-col items-center justify-center p-6 relative overflow-hidden"
      style={{ backgroundColor: "#FFEDD5" }}
    >
      {/* Background ambient blobs */}
      <div
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] rounded-full blur-[100px] pointer-events-none"
        style={{ backgroundColor: "rgba(244, 165, 115, 0.1)" }}
      />
      <div
        className="absolute bottom-0 right-1/4 w-[300px] h-[300px] rounded-full blur-[80px] pointer-events-none"
        style={{ backgroundColor: "rgba(176, 165, 209, 0.08)" }}
      />

      <div className="relative z-10 flex flex-col items-center text-center max-w-md w-full">
        {/* Friendly icon container */}
        <div className="relative w-24 h-24 mb-8">
          <div
            className="absolute inset-0 rounded-3xl rotate-3"
            style={{ backgroundColor: "rgba(244, 165, 115, 0.15)" }}
          />
          <div
            className="absolute inset-0 rounded-3xl -rotate-3 flex items-center justify-center"
            style={{
              backgroundColor: "#ffffff",
              boxShadow: "0 8px 24px rgba(244, 165, 115, 0.2)",
            }}
          >
            <UserX className="w-10 h-10" style={{ color: "#F4A573" }} />
          </div>
        </div>

        <h1
          className="text-3xl font-bold mb-3 tracking-tight"
          style={{
            color: "#1B3A47",
            fontFamily: "var(--font-nunito, Nunito, sans-serif)",
          }}
        >
          Profile Not Found
        </h1>

        <p
          className="mb-8 leading-relaxed"
          style={{
            color: "#5C6B7A",
            fontFamily: "var(--font-nunito, Nunito, sans-serif)",
          }}
        >
          We couldn&apos;t find a public profile with that username. They might
          not have set one up yet, or the link might be incorrect.
        </p>

        <div className="flex flex-col sm:flex-row items-center gap-3 w-full">
          <Link
            href="/discover"
            className="w-full sm:w-auto flex-1 flex items-center justify-center gap-2 px-6 py-3 rounded-full font-semibold transition-all hover:-translate-y-0.5"
            style={{
              backgroundColor: "#ffffff",
              color: "#1B3A47",
              boxShadow: "0 4px 12px rgba(244, 165, 115, 0.12)",
              fontFamily: "var(--font-nunito, Nunito, sans-serif)",
            }}
          >
            <Search className="w-4 h-4" style={{ color: "#F4A573" }} />
            Discover Hackathons
          </Link>

          <Link
            href="/"
            className="w-full sm:w-auto flex-1 flex items-center justify-center gap-2 px-6 py-3 rounded-full font-semibold transition-all hover:-translate-y-0.5"
            style={{
              background: "linear-gradient(135deg, #F4A573, #F5867B)",
              color: "#ffffff",
              boxShadow: "0 4px 12px rgba(244, 165, 115, 0.3)",
              fontFamily: "var(--font-nunito, Nunito, sans-serif)",
            }}
          >
            <Home className="w-4 h-4" />
            Go Home
          </Link>
        </div>

        {/* Soft decorative element */}
        <div
          className="mt-12 pt-8 w-full flex items-center justify-center gap-3"
          style={{
            borderTop: "1px solid rgba(244, 165, 115, 0.15)",
            opacity: 0.6,
          }}
        >
          <Heart className="w-3 h-3" style={{ color: "#F4A573" }} />
          <span
            className="text-xs tracking-wide"
            style={{
              color: "#8C9BA8",
              fontFamily: "var(--font-nunito, Nunito, sans-serif)",
            }}
          >
            404 · Profile not found
          </span>
        </div>
      </div>
    </div>
  );
}
