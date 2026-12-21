"use client";
import { PageBanner } from "@/components/page-banner";

import LoadingState from "@/components/loading-state";

import { useEffect, useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";

type InvitePayload = {
  role: string;
  hackathon_name: string;
};

function InviteContent() {
  const router = useRouter();
  const supabase = createClient();
  const { toast } = useToast();

  const [invite, setInvite] = useState<InvitePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [accepting, setAccepting] = useState(false);
  const token = useSearchParams().get("token") || "";

  useEffect(() => {
    const loadInvite = async () => {
      if (!token) {
        return;
      }

      try {
        const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (!session) {
          const next = "/invite/accept?token=" + encodeURIComponent(token);
          router.replace("/login?next=" + encodeURIComponent(next));
          return;
        }
        const res = await fetch(`${apiUrl}/api/team-invites/preview`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${session.access_token}`,
          },
          body: JSON.stringify({ token }),
        });
        const data = await res.json();
        if (!res.ok) {
          toast({
            title: "Invalid invite",
            description: data.error || "Invite not found.",
            variant: "destructive",
          });
        } else {
          setInvite(data);
        }
      } catch {
        toast({
          title: "Failed to load invite",
          description: "Please try again later.",
          variant: "destructive",
        });
      } finally {
        setLoading(false);
      }
    };

    loadInvite();
  }, [token, toast, router, supabase]);

  const acceptInvite = async () => {
    if (!token || !invite) return;
    setAccepting(true);

    const { data: userData } = await supabase.auth.getUser();
    if (!userData.user) {
      const nextPath = encodeURIComponent(`/invite/accept?token=${token}`);
      router.push(`/login?next=${nextPath}`);
      return;
    }

    const { data: sessionData } = await supabase.auth.getSession();
    const accessToken = sessionData.session?.access_token;
    if (!accessToken) {
      toast({ title: "Session expired", description: "Please sign in again.", variant: "destructive" });
      setAccepting(false);
      return;
    }

    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";
      const res = await fetch(`${apiUrl}/api/team-invites/accept`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ token }),
      });
      const data = await res.json();

      if (!res.ok) {
        toast({
          title: "Could not accept invite",
          description: data.error || "Please try again.",
          variant: "destructive",
        });
        return;
      }

      toast({ title: "Invite accepted", description: "You now have access to this hackathon." });
      router.replace(`/hackathon/${data.hackathon_id}`);
    } catch {
      toast({ title: "Could not accept invite", description: "Please try again.", variant: "destructive" });
    } finally {
      setAccepting(false);
    }
  };

  if (loading && token) {
    return <LoadingState fullPage label="Loading invitation" />;
  }

  if (!token || !invite) {
    return (
      <div className="space-y-4">
        <PageBanner title="Invite not available" scene="mail" />
        <p className="text-[#5C6B7A]">
          Check that you signed in with the invited email address. The invitation may also have expired.
        </p>
        <Button onClick={() => router.push("/dashboard")}>Go to Dashboard</Button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <PageBanner title="Team Invite" scene="mail" />
      <p className="text-[#5C6B7A]">
        You are invited to join <strong>{invite.hackathon_name}</strong> as{" "}
        <strong>{invite.role || "Member"}</strong>.
      </p>
      <Button onClick={acceptInvite} disabled={accepting} className="w-full">
        {accepting ? "Accepting..." : "Accept Invite"}
      </Button>
    </div>
  );
}

export default function AcceptInvitePage() {
  return (
    <Suspense fallback={<LoadingState fullPage label="Loading invitation" />}>
      <main className="ht-sky">
        <InviteContent />
      </main>
    </Suspense>
  );
}
