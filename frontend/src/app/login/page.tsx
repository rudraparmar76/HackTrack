"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Mail, Lock, User, Chrome } from "lucide-react";
import Link from "next/link";
import Logo from "@/components/Logo";
import Mascot from "@/components/landing/Mascot";

export default function LoginPage() {
  const router = useRouter();
  const supabase = createClient();
  const { toast } = useToast();
  const [nextPath, setNextPath] = useState("/dashboard");
  const [isLogin, setIsLogin] = useState(true);
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const next = params.get("next");
    if (next) {
      setNextPath(next);
    }
  }, []);

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (isLogin) {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        toast({ title: "Welcome back!", description: "Successfully signed in." });
      } else {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { name, full_name: name } },
        });
        if (error) throw error;
        toast({ title: "Account created!", description: "Please check your email to verify your account." });
      }
      router.push(nextPath);
      router.refresh();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Something went wrong",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleAuth = async () => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}` },
    });
    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-12 relative overflow-hidden bg-gradient-to-b from-[#FFEDD5] via-[#FFE2C5] to-[#FFEDD5] text-[#1B3A47]">
      {/* Background Soft Floating Pastels */}
      <div className="absolute top-12 left-10 w-64 h-64 rounded-full bg-[#B0A5D1]/20 blur-3xl pointer-events-none anim-float" />
      <div className="absolute bottom-12 right-10 w-72 h-72 rounded-full bg-[#9DB67A]/20 blur-3xl pointer-events-none anim-breathe" />

      <div className="relative w-full max-w-md z-10 flex flex-col items-center">
        {/* Mascot Header */}
        <Mascot
          size={100}
          mood="calm"
          showSpeechBubble={true}
          speechText="Take a moment. We'll wait."
          className="mb-2"
        />

        {/* Logo */}
        <Link href="/" className="flex items-center justify-center mb-6">
          <Logo size="md" showText={true} />
        </Link>

        {/* Card */}
        <div className="w-full bg-white/90 backdrop-blur-md rounded-[32px] p-8 sm:p-10 border border-[#F4A573]/30 shadow-warm">
          <div className="text-center mb-6">
            <h1 className="text-2xl font-display font-bold text-[#1B3A47]">
              {isLogin ? "Welcome Back" : "Join HackTrack"}
            </h1>
            <p className="font-script text-xl text-[#F4A573] mt-1">
              {isLogin
                ? "find your calm and resume your build"
                : "a peaceful sanctuary for your hackathon sprints"}
            </p>
          </div>

          {/* Google OAuth */}
          <Button
            variant="outline"
            className="w-full mb-6 h-12 gap-3 font-sans font-bold text-sm rounded-pill border-[#F4A573]/35 text-[#1B3A47] hover:bg-[#F4A573]/15 transition-all shadow-warm-sm"
            onClick={handleGoogleAuth}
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
          <form onSubmit={handleEmailAuth} className="space-y-4">
            {!isLogin && (
              <div className="space-y-1.5">
                <Label htmlFor="name" className="text-xs font-bold text-[#5C6B7A] pl-2">Name</Label>
                <div className="relative">
                  <User className="absolute left-3.5 top-3.5 h-4 w-4 text-[#F4A573]" />
                  <Input
                    id="name"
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
              <Label htmlFor="email" className="text-xs font-bold text-[#5C6B7A] pl-2">Email</Label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-3.5 h-4 w-4 text-[#F4A573]" />
                <Input
                  id="email"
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
              <Label htmlFor="password" className="text-xs font-bold text-[#5C6B7A] pl-2">Password</Label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-3.5 h-4 w-4 text-[#F4A573]" />
                <Input
                  id="password"
                  type="password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pl-10 h-11 rounded-pill bg-[#FFFDFB] border-[#F4A573]/30 focus-visible:ring-[#F4A573] text-[#1B3A47]"
                  required
                  minLength={6}
                />
              </div>
            </div>
            <Button
              type="submit"
              className="w-full h-12 rounded-pill bg-[#F4A573] hover:bg-[#E89460] text-white font-bold text-sm shadow-warm transition-all"
              disabled={loading}
            >
              {loading ? (
                <span className="flex items-center gap-2">
                  <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  {isLogin ? "Signing in..." : "Creating account..."}
                </span>
              ) : (
                isLogin ? "Sign In →" : "Create Account →"
              )}
            </Button>
          </form>

          {/* Toggle */}
          <p className="text-center text-sm text-[#5C6B7A] mt-6">
            {isLogin ? "Don't have an account?" : "Already have an account?"}{" "}
            <button
              onClick={() => setIsLogin(!isLogin)}
              className="text-[#F4A573] hover:text-[#E89460] font-bold transition-colors"
            >
              {isLogin ? "Sign up" : "Sign in"}
            </button>
          </p>
        </div>

        {/* Bottom text */}
        <p className="text-center text-xs text-[#8C9BA8] mt-6">
          Protected with care • Free for all developers
        </p>
      </div>
    </div>
  );
}
