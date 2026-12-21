"use client";
import Flight from "@/components/landing/Flight";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { returnPath } from "@/lib/urls";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Mail, Lock, User, Chrome, Eye, EyeOff } from "lucide-react";
import Link from "next/link";
import Logo from "@/components/Logo";

export default function LoginPage() {
  return (
    <Suspense fallback={<p role="status">Loading account options…</p>}>
      <AccountForm />
    </Suspense>
  );
}

function AccountForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = returnPath(params.get("next"));
  const redirect = () => window.location.origin + "/auth/callback?next=" + encodeURIComponent(next);
  const supabase = createClient();
  const [login, setLogin] = useState<boolean | null>(null);
  const isLogin = login ?? params.get("mode") !== "signup";
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [visible, setVisible] = useState(false);
  const [verification, setVerification] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [confirmationCount, setConfirmationCount] = useState(0);
  const [notice, setNotice] = useState("");
  const [failure, setFailure] = useState(
    params.get("error") === "confirmation"
      ? "We couldn’t confirm your sign-in. Open the latest link in the browser you used to sign up, or sign in here if already verified."
      : "",
  );

  useEffect(() => {
    if (!confirmationCount) return;
    const resendAt = Date.now() + 60_000;
    const timer = window.setInterval(() => {
      const left = Math.max(0, Math.ceil((resendAt - Date.now()) / 1000));
      setSeconds(left);
      if (!left) window.clearInterval(timer);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [confirmationCount]);

  function startCooldown() {
    setSeconds(60);
    setConfirmationCount(count => count + 1);
  }

  function switchMode(signIn: boolean) {
    setVerification(false);
    setPassword("");
    setVisible(false);
    setFailure("");
    setNotice("");
    setLogin(signIn);
  }

  async function authenticate(method: "email" | "google" | "resend") {
    if (loading) return;
    setFailure("");
    setNotice("");
    setLoading(true);
    try {
      if (method === "google") {
        const { error } = await supabase.auth.signInWithOAuth({
          provider: "google",
          options: { redirectTo: redirect() },
        });
        if (error) throw error;
        return;
      }
      if (method === "resend") {
        const { error } = await supabase.auth.resend({
          type: "signup",
          email,
          options: { emailRedirectTo: redirect() },
        });
        if (error) throw error;
        startCooldown();
        setNotice("Check your inbox for the latest link.");
        return;
      }
      if (isLogin) {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error?.code === "email_not_confirmed") {
          setVerification(true);
          setPassword("");
          return;
        }
        if (error) throw error;
      } else {
        if (!name.trim()) return setFailure("Enter your name to create your account.");
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { name: name.trim(), full_name: name.trim() }, emailRedirectTo: redirect() },
        });
        if (error) throw error;
        if (!data.session) {
          setPassword("");
          startCooldown();
          setVerification(true);
          return;
        }
      }
      router.replace(next);
      router.refresh();
    } catch (error) {
      setFailure(error instanceof Error ? error.message : "Couldn’t connect. Try again.");
    } finally {
      setLoading(false);
    }
  }

  const errorMessage = failure && (
    <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-900">
      {failure}
    </p>
  );

  return (
    <main className="ht-login">
      <div className="ht-login-art" aria-hidden>
        <Flight className="ht-flight" />
        <p>Your hackathon,<br/><em className="ht-serif">start to finish.</em></p>
      </div>
      <div className="ht-login-form w-full min-w-0 max-w-md">
        <Link href="/" className="flex justify-center mb-5">
          <Logo size="md" showText />
        </Link>
        <div className="rounded-[26px] border border-[#edceb3] bg-white p-5 shadow-warm sm:p-8">
          {verification ? (
            <div className="space-y-4 text-center text-sm">
              <Mail className="mx-auto size-12 rounded-2xl bg-orange-100 p-3 text-[#954217]" />
              <h1 className="text-2xl font-display font-bold">Check your email</h1>
              <p role="status">
                Open the confirmation link in this browser. Check the inbox for
                <strong className="mt-1 block break-all">{email}</strong>
              </p>
              <p>Can’t find it? Check spam or request a new link.</p>
              {errorMessage}
              <p role="status">{notice}</p>
              <Button
                className="w-full h-11 rounded-xl bg-[#1b3a47] text-white"
                disabled={loading || seconds > 0}
                onClick={() => authenticate("resend")}
              >
                {seconds ? "Resend in " + seconds + "s" : "Resend confirmation"}
              </Button>
              <div className="flex justify-between gap-2 font-bold text-[#8d4015]">
                <button className="min-h-11 underline" disabled={loading} onClick={() => switchMode(false)}>
                  Change email
                </button>
                <button className="min-h-11 underline" disabled={loading} onClick={() => switchMode(true)}>
                  Go to sign in
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="text-center mb-4">
                <h1 className="text-2xl font-display font-bold">
                  {isLogin ? "Welcome back" : "Join HackTrack"}
                </h1>
                <p className="text-sm mt-1 text-[#526672]">
                  {isLogin ? "New to HackTrack?" : "Already have an account?"}{" "}
                  <button
                    disabled={loading}
                    onClick={() => switchMode(!isLogin)}
                    className="min-h-10 text-[#8d4015] underline font-bold"
                  >
                    {isLogin ? "Sign up" : "Sign in"}
                  </button>
                </p>
                {next.startsWith("/discover?search=") && (
                  <p className="text-sm">We’ll take you back to your event. Choose Track there to save it.</p>
                )}
              </div>
              <Button
                variant="outline"
                className="w-full mb-6 h-12 gap-3 font-sans font-bold text-sm rounded-pill border-[#F4A573]/35 text-[#1B3A47] hover:bg-[#F4A573]/15 transition-all shadow-warm-sm"
                disabled={loading}
                onClick={() => authenticate("google")}
              >
                <Chrome className="w-5 h-5 text-[#F4A573]" />
                Continue with Google
              </Button>

              {/* Divider */}
              <div className="relative mb-6">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-[#F4A573]/20" />
                </div>
                <div className="relative flex justify-center text-xs uppercase">
                  <span className="px-3 bg-white font-semibold text-[#8C9BA8]">or with email</span>
                </div>
              </div>

              {/* Email Form */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void authenticate("email");
                }}
                className="space-y-3"
              >
                {!isLogin && (
                  <div className="space-y-1.5">
                    <Label htmlFor="name" className="text-xs font-bold text-[#5C6B7A] pl-2">
                      Name
                    </Label>
                    <div className="relative">
                      <User className="absolute left-3.5 top-3.5 h-4 w-4 text-[#F4A573]" />
                      <Input
                        id="name"
                        autoComplete="name"
                        placeholder="Your name"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        className="pl-10 h-11 rounded-pill bg-[#FFFDFB] border-[#F4A573]/30 focus-visible:ring-[#F4A573] text-[#1B3A47]"
                        required={!isLogin}
                      />
                    </div>
                  </div>
                )}
                <div className="space-y-1.5">
                  <Label htmlFor="email" className="text-xs font-bold text-[#5C6B7A] pl-2">
                    Email
                  </Label>
                  <div className="relative">
                    <Mail className="absolute left-3.5 top-3.5 h-4 w-4 text-[#F4A573]" />
                    <Input
                      id="email"
                      autoComplete="email"
                      type="email"
                      placeholder="builder@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="pl-10 h-11 rounded-pill bg-[#FFFDFB] border-[#F4A573]/30 focus-visible:ring-[#F4A573] text-[#1B3A47]"
                      required
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="password" className="text-xs font-bold text-[#5C6B7A] pl-2">
                    Password
                  </Label>
                  <div className="relative">
                    <Lock className="absolute left-3.5 top-3.5 h-4 w-4 text-[#F4A573]" />
                    <Input
                      id="password"
                      type={visible ? "text" : "password"}
                      autoComplete={isLogin ? "current-password" : "new-password"}
                      aria-describedby={isLogin ? undefined : "password-help"}
                      placeholder="••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="pl-10 pr-12 h-11 rounded-pill bg-[#FFFDFB] border-[#dda97e] text-[#1B3A47]"
                      required
                      minLength={isLogin ? undefined : 6}
                    />
                    <button
                      type="button"
                      aria-label={visible ? "Hide password" : "Show password"}
                      onClick={() => setVisible((v) => !v)}
                      className="absolute right-0 top-0 grid size-11 place-items-center"
                    >
                      {visible ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                  {!isLogin && (
                    <p id="password-help" className="pl-2 text-xs text-[#526672]">
                      Use at least 6 characters.
                    </p>
                  )}
                </div>
                {errorMessage}
                <Button
                  type="submit"
                  className="w-full h-12 rounded-pill bg-[#1b3a47] hover:bg-[#305868] text-white font-bold text-sm"
                  disabled={loading}
                >
                  {loading ? "Please wait…" : isLogin ? "Sign in" : "Create account"}
                </Button>
              </form>
            </>
          )}
        </div>
      </div>
    </main>
  );
}
