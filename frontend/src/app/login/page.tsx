"use client";
import Flight from "@/components/landing/Flight";

import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { returnPath } from "@/lib/urls";
import { createClient } from "@/lib/supabase/client";
import { ArrowRight, Eye, EyeOff, LoaderCircle } from "lucide-react";
import home from "@/components/landing/home.module.css";
import s from "./account.module.css";
import Link from "next/link";
import Logo from "@/components/Logo";

export default function LoginPage() {
  return (
    <div className={home.home + " " + s.page}>
      <header className={home.nav + " " + s.header}>
        <div className={home.wrap + " " + home.navBar}>
          <Link href="/" aria-label="HackTrack home"><Logo size="md" /></Link>
          <Link className={s.explore} href="/discover">
            <span>Discover<span className={s.detail}> hackathons</span></span> <ArrowRight size={16} aria-hidden />
          </Link>
        </div>
      </header>
      <main className={home.sky + " " + s.sky}>
        <div className={s.content}>
          <section className={s.card + " ht-in"} aria-labelledby="account-title">
            <Suspense fallback={<p role="status">Loading account options…</p>}>
              <AccountForm />
            </Suspense>
          </section>
          <div className={s.art} aria-hidden="true">
            <p>Your hackathon,<br />
              <em>start to finish.
                <svg viewBox="0 0 410 20" preserveAspectRatio="none">
                  <path d="M4 16Q132 -9 375 7T403 13Q175 5 4 19Z" fill="#ffad69" />
                </svg>
              </em>
            </p>
            <Flight className={s.flight} />
          </div>
        </div>
      </main>
    </div>
  );
}

function AccountForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = returnPath(params.get("next"));
  const redirect = () => window.location.origin + "/auth/callback?next=" + encodeURIComponent(next);
  const supabase = createClient();
  const isLogin = params.get("mode") !== "signup";
  const [pending, setPending] = useState<"email" | "google" | "resend" | null>(null);
  const loading = pending !== null;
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
    const url = new URL(window.location.href);
    url.searchParams.delete("error");
    if (signIn) url.searchParams.delete("mode");
    else url.searchParams.set("mode", "signup");
    window.history.replaceState(null, "", url);
  }

  async function authenticate(method: "email" | "google" | "resend") {
    if (loading) return;
    setFailure("");
    setNotice("");
    setPending(method);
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
          setVisible(false);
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
          setVisible(false);
          setVerification(true);
          return;
        }
      }
      router.replace(next);
      router.refresh();
    } catch (error) {
      setFailure(error instanceof Error ? error.message : "Couldn’t connect. Try again.");
    } finally {
      setPending(null);
    }
  }

  const screen = verification ? "confirm" : isLogin ? "login" : "signup";
  const previousScreen = useRef(screen);
  useEffect(() => {
    if (screen !== previousScreen.current) {
      document.getElementById("account-title")?.focus();
      previousScreen.current = screen;
    }
  }, [screen]);

  const errorMessage = failure && (
    <p role="alert" className={s.error}>{failure}</p>
  );

  if (verification) {
    return (
      <div className={s.confirm}>
        <h1 id="account-title" tabIndex={-1}>Check your email</h1>
        <p role="status">Open the confirmation link sent to <strong>{email}</strong> in this browser.</p>
        <p>Can’t find it? Check your spam folder or request a new link.</p>
        {errorMessage}
        {notice && <p role="status" className={s.note}>{notice}</p>}
        <button className={home.primary} disabled={loading || seconds > 0} onClick={() => authenticate("resend")}>
          {seconds ? "Resend in " + seconds + "s" : loading ? "Sending…" : "Resend confirmation"}
        </button>
        <div className={s.options}>
          <button disabled={loading} onClick={() => switchMode(false)}>Change email</button>
          <button disabled={loading} onClick={() => switchMode(true)}>Go to sign in</button>
        </div>
      </div>
    );
  }

  return (
    <>
      <h1 id="account-title" tabIndex={-1}>{isLogin ? "Welcome back" : "Join HackTrack"}</h1>
      <p className={s.switch}>
        {isLogin ? "New to HackTrack?" : "Already have an account?"}{" "}
        <button disabled={loading} onClick={() => switchMode(!isLogin)}>
          {isLogin ? "Sign up" : "Sign in"}
        </button>
      </p>
      {next.startsWith("/discover?search=") && (
        <p className={s.note}>We’ll take you back to your event. Choose Track there to save it.</p>
      )}
      <button className={home.secondary} disabled={loading} onClick={() => authenticate("google")}>
        {pending === "google" ? <LoaderCircle className="animate-spin" size={19} aria-hidden /> : <GoogleMark />}
        Continue with Google
      </button>
      <div className={s.divider}>or use email</div>
      <form onSubmit={e => { e.preventDefault(); void authenticate("email"); }} aria-busy={loading}>
        {!isLogin && (
          <div>
            <label htmlFor="name">Name</label>
            <input id="name" autoComplete="name" placeholder="Your name" required
              value={name} onChange={e => setName(e.target.value)} disabled={loading} />
          </div>
        )}
        <div>
          <label htmlFor="email">Email</label>
          <input id="email" autoComplete="email" type="email" placeholder="you@example.com" required
            value={email} onChange={e => setEmail(e.target.value)} disabled={loading} />
        </div>
        <div>
          <label htmlFor="password">Password</label>
          <div className={s.password}>
            <input id="password" type={visible ? "text" : "password"}
              autoComplete={isLogin ? "current-password" : "new-password"}
              aria-describedby={isLogin ? undefined : "password-help"}
              placeholder={isLogin ? "Enter your password" : "Create a password"}
              value={password} onChange={e => setPassword(e.target.value)}
              required minLength={isLogin ? undefined : 6} disabled={loading} />
            <button type="button" aria-label={visible ? "Hide password" : "Show password"}
              onClick={() => setVisible(v => !v)} disabled={loading}>
              {visible ? <EyeOff size={19} aria-hidden /> : <Eye size={19} aria-hidden />}
            </button>
          </div>
          {!isLogin && <p id="password-help" className={s.hint}>Use at least 6 characters.</p>}
        </div>
        {errorMessage}
        <button type="submit" className={home.primary} disabled={loading}>
          {pending === "email" ? "Please wait…" : isLogin ? "Sign in" : "Create account"}
          {pending === "email" ? <LoaderCircle className="animate-spin" size={18} aria-hidden /> : <ArrowRight size={18} aria-hidden />}
        </button>
      </form>
    </>
  );
}

function GoogleMark() {
  return (
    <svg width="19" height="19" viewBox="0 0 18 18" aria-hidden="true">
      <path fill="#4285F4" d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.71v2.26h2.91c1.71-1.57 2.69-3.89 2.69-6.61Z" />
      <path fill="#34A853" d="M9 18c2.43 0 4.47-.81 5.96-2.18l-2.91-2.26c-.81.54-1.84.86-3.05.86-2.34 0-4.33-1.58-5.04-3.71H.96v2.33A9 9 0 0 0 9 18Z" />
      <path fill="#FBBC05" d="M3.96 10.71a5.41 5.41 0 0 1 0-3.42V4.96h-3a9 9 0 0 0 0 8.08Z" />
      <path fill="#EA4335" d="M9 3.58c1.32 0 2.51.45 3.44 1.35l2.58-2.58A8.65 8.65 0 0 0 9 0 9 9 0 0 0 .96 4.96l3 2.33C4.67 5.16 6.66 3.58 9 3.58Z" />
    </svg>
  );
}
