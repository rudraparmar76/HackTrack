import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export default async function ProfileRedirectPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("username,is_public")
    .eq("id", user.id)
    .maybeSingle();

  const username = profile?.username?.trim();

  if (username && profile?.is_public) {
    redirect(`/u/${username}`);
  }

  redirect("/settings");
}
