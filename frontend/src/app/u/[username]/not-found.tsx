import Link from "next/link";
import { Home, Search } from "lucide-react";
import { PageBanner } from "@/components/page-banner";
import styles from "@/components/workspace.module.css";

export default function ProfileNotFound() {
  return (
    <main className="ht-sky">
      <div className="space-y-4">
        <PageBanner title="Profile not found" scene="compass" />
        <p>We couldn’t find a public profile with that username. Check the link or ask the builder if their profile is public.</p>
        <div className="flex flex-wrap gap-3">
          <Link href="/discover" className={styles.primary}><Search size={17} />Discover events</Link>
          <Link href="/" className={styles.secondary}><Home size={17} />Go home</Link>
        </div>
      </div>
    </main>
  );
}
