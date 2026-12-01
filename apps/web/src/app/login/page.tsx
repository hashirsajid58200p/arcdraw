"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, CheckCircle2, Github, KeyRound, Mail, Moon, ShieldCheck, Sun } from "lucide-react";
import { BRAND } from "@unamed/shared";
import { BrandLogo, OwlMascot } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { apiClient, getApiBase, setClientAuthToken } from "@/lib/apiClient";
import { useAuth } from "@/lib/useAuth";
import { useUiStore } from "@/stores/uiStore";

type AuthMode = "signin" | "signup" | "verify" | "forgot";

function LoginContent() {
  const router = useRouter();
  const params = useSearchParams();
  const { refresh } = useAuth();
  const theme = useUiStore((s) => s.theme);
  const setTheme = useUiStore((s) => s.setTheme);

  const [mode, setMode] = useState<AuthMode>("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [providers, setProviders] = useState({
    google: false,
    github: false,
    email: false,
  });

  const inviteToken = params.get("invite");

  const finalizeRedirect = async (nextPath?: string | null) => {
    if (inviteToken) {
      try {
        await apiClient.acceptWorkspaceInvite(inviteToken);
      } catch {
        // Ignore stale invite tokens
      }
    }
    await refresh();
    router.push(nextPath || params.get("next") || "/dashboard");
  };

  useEffect(() => {
    apiClient
      .getAuthProviders()
      .then(setProviders)
      .catch(() => {});

    const oauthToken = params.get("oauthToken");
    const oauthErr = params.get("error");
    const nextPath = params.get("next") || "/dashboard";
    if (oauthErr) {
      setError(`Sign-in failed (${oauthErr.replace(/_/g, " ")}). Please try again.`);
    }
    if (oauthToken) {
      setClientAuthToken(oauthToken);
      void finalizeRedirect(nextPath);
    }
  }, [params]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const { session } = await apiClient.loginWithPassword({
        email: email.trim(),
        password,
      });
      setClientAuthToken(session.token);
      await finalizeRedirect();
    } catch {
      setError("Invalid email or password.");
    } finally {
      setLoading(false);
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiClient.registerAccount({
        email: email.trim(),
        name: name.trim() || email.split("@")[0] || "Builder",
        password,
      });
      setClientAuthToken(res.session.token);
      if (providers.email || res.verificationSent) {
        setNotice(`Verification code sent to ${email.trim()}. Check your inbox!`);
        setMode("verify");
      } else {
        await finalizeRedirect("/dashboard");
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      setError(
        msg.includes("409") || msg.includes("EMAIL_EXISTS")
          ? "An account with this email already exists. Try signing in."
          : "Could not create account. Password must be at least 6 characters.",
      );
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await apiClient.verifyEmailCode({ email: email.trim(), code: otpCode.trim() });
      setNotice("Email verified! Opening workspace...");
      await finalizeRedirect("/dashboard");
    } catch {
      setError("Invalid or expired verification code.");
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (!otpCode.trim()) {
        await apiClient.forgotPassword(email.trim());
        setNotice("If an account exists, a reset code was emailed. Enter it below.");
      } else {
        await apiClient.resetPassword({
          email: email.trim(),
          code: otpCode.trim(),
          newPassword,
        });
        setNotice("Password updated! Sign in with your new password.");
        setPassword("");
        setOtpCode("");
        setMode("signin");
      }
    } catch {
      setError("Invalid code or password reset failed.");
    } finally {
      setLoading(false);
    }
  };

  const apiBase = getApiBase();

  return (
    <main
      className="relative flex min-h-screen items-center justify-center bg-[var(--bg-app)] p-4 sm:p-6"
      style={{
        backgroundImage: "radial-gradient(var(--border-subtle) 1px, transparent 1px)",
        backgroundSize: "24px 24px",
      }}
    >
      <button
        type="button"
        onClick={() => setTheme(theme === "light" ? "dark" : "light")}
        aria-label="Toggle color theme"
        data-testid="login-theme-toggle"
        className="t-interactive fixed right-5 top-5 z-20 flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] shadow-xs hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
      >
        {theme === "light" ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
      </button>
      <div className="grid w-full max-w-4xl overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-[var(--shadow-popover)] md:grid-cols-[1fr_1.15fr]">
        {/* Left Owl Companion Panel */}
        <div className="hidden flex-col justify-between border-r border-[var(--border-subtle)] bg-gradient-to-br from-[#EB9B16]/12 via-[var(--bg-surface)] to-[#EB9B16]/5 p-7 md:flex">
          <div>
            <Link href="/" className="inline-flex items-center">
              <BrandLogo size={30} />
            </Link>
            <h2 className="mt-6 text-lg font-semibold tracking-tight">
              Your visual workspace awaits.
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
              Diagrams, engineering wireframes, multi-page boards, and live multiplayer sync powered
              by collaborative rooms and AI diagram generation.
            </p>
          </div>

          <div className="my-4 flex flex-col items-center">
            <div className="flex h-60 w-60 items-center justify-center rounded-full border border-[var(--accent)]/20 bg-[radial-gradient(circle,rgba(235,155,22,0.14)_0%,transparent_72%)]">
              <OwlMascot pose="signin" className="h-52 w-52 drop-shadow-md" />
            </div>
            <div className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1 text-[11px] font-medium text-[var(--text-secondary)] shadow-2xs">
              <ShieldCheck className="h-3.5 w-3.5 text-[var(--text-accent)]" />
              30-day encrypted studio access
            </div>
          </div>

          <p className="text-[11px] text-[var(--text-muted)]">
            Cloud-synced boards with local offline fallback
          </p>
        </div>

        {/* Right Auth Card */}
        <div className="flex flex-col justify-center p-6 sm:p-8">
          <div className="mb-4 flex items-center justify-between md:hidden">
            <Link href="/">
              <BrandLogo size={26} />
            </Link>
          </div>

          {mode === "signin" || mode === "signup" ? (
            <div className="flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-app)] p-1 text-xs">
              <button
                type="button"
                onClick={() => {
                  setMode("signin");
                  setError(null);
                }}
                className={`flex-1 rounded-lg py-1.5 font-medium transition ${
                  mode === "signin"
                    ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-2xs"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("signup");
                  setError(null);
                }}
                className={`flex-1 rounded-lg py-1.5 font-medium transition ${
                  mode === "signup"
                    ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-2xs"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                Create Account
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
              <div>
                <h1 className="text-sm font-semibold text-[var(--text-primary)]">
                  {mode === "forgot" ? "Reset your password" : "Verify your email"}
                </h1>
                <p className="text-[11px] text-[var(--text-muted)]">
                  {mode === "forgot"
                    ? "Receive a 6-digit recovery code by email"
                    : "Confirm your inbox code to unlock your studio"}
                </p>
              </div>
              <button
                type="button"
                data-testid="back-to-signin-btn"
                onClick={() => {
                  setMode("signin");
                  setError(null);
                  setNotice(null);
                }}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-[var(--text-accent)] hover:bg-[var(--bg-muted)]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to Sign In
              </button>
            </div>
          )}

          {inviteToken && (
            <div className="mt-3 rounded-lg border border-[var(--accent)]/30 bg-[var(--bg-active-tool)] px-3 py-2 text-xs text-[var(--accent)]">
              Sign in or create an account to accept your workspace invite.
            </div>
          )}

          {error && (
            <div className="mt-3 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-600 dark:text-red-400">
              {error}
            </div>
          )}

          {notice && (
            <div className="mt-3 flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              <span>{notice}</span>
            </div>
          )}

          {mode === "signin" && (
            <form onSubmit={handleSignIn} className="mt-4 space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-medium text-[var(--text-secondary)]">Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@studio.com"
                  className="h-9 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] px-3 outline-none focus:border-[var(--accent)]"
                />
              </div>
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label className="font-medium text-[var(--text-secondary)]">Password</label>
                  <button
                    type="button"
                    onClick={() => {
                      setMode("forgot");
                      setOtpCode("");
                      setNotice(null);
                    }}
                    className="text-[11px] text-[var(--accent)] hover:underline"
                  >
                    Forgot?
                  </button>
                </div>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="h-9 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] px-3 outline-none focus:border-[var(--accent)]"
                />
              </div>
              <Button type="submit" className="w-full" disabled={loading}>
                <KeyRound className="h-3.5 w-3.5" />
                Sign In with Email
              </Button>
            </form>
          )}

          {mode === "signup" && (
            <form onSubmit={handleSignUp} className="mt-4 space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-medium text-[var(--text-secondary)]">Full Name</label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ada Lovelace"
                  className="h-9 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] px-3 outline-none focus:border-[var(--accent)]"
                />
              </div>
              <div>
                <label className="mb-1 block font-medium text-[var(--text-secondary)]">Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="ada@example.com"
                  className="h-9 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] px-3 outline-none focus:border-[var(--accent)]"
                />
              </div>
              <div>
                <label className="mb-1 block font-medium text-[var(--text-secondary)]">
                  Password (min 6 chars)
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Create a strong password"
                  className="h-9 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] px-3 outline-none focus:border-[var(--accent)]"
                />
              </div>
              <Button type="submit" className="w-full" disabled={loading}>
                <Mail className="h-3.5 w-3.5" />
                Create Free Account
              </Button>
            </form>
          )}

          {mode === "verify" && (
            <form onSubmit={handleVerifyOtp} className="mt-4 space-y-3 text-xs">
              <p className="text-[var(--text-secondary)]">
                Enter the 6-digit verification code sent to <strong>{email}</strong>.
              </p>
              <input
                required
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value)}
                placeholder="123456"
                className="h-10 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] px-3 text-center font-mono text-base tracking-[0.35em] outline-none focus:border-[var(--accent)]"
              />
              <Button type="submit" className="w-full" disabled={loading}>
                Verify &amp; Open Workspace
              </Button>
              <div className="flex justify-between text-[11px]">
                <button
                  type="button"
                  onClick={() => void apiClient.resendVerificationCode(email)}
                  className="text-[var(--accent)] hover:underline"
                >
                  Resend code
                </button>
                <button
                  type="button"
                  onClick={() => void finalizeRedirect()}
                  className="text-[var(--text-muted)] hover:underline"
                >
                  Skip for now →
                </button>
              </div>
            </form>
          )}

          {mode === "forgot" && (
            <form onSubmit={handleResetPassword} className="mt-4 space-y-3 text-xs">
              <p className="text-[var(--text-secondary)]">
                Request a verification code via email and set a new password.
              </p>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Your account email"
                className="h-9 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] px-3 outline-none focus:border-[var(--accent)]"
              />
              <input
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value)}
                placeholder="6-digit code (after sending)"
                className="h-9 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] px-3 font-mono outline-none focus:border-[var(--accent)]"
              />
              {otpCode && (
                <input
                  type="password"
                  minLength={6}
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="New password"
                  className="h-9 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] px-3 outline-none focus:border-[var(--accent)]"
                />
              )}
              <Button type="submit" className="w-full" disabled={loading}>
                {otpCode ? "Update Password" : "Send Reset Code"}
              </Button>
            </form>
          )}

          {(mode === "signin" || mode === "signup") && (providers.google || providers.github) && (
            <>
              <div className="my-4 flex items-center gap-2">
                <div className="h-px flex-1 bg-[var(--border-subtle)]" />
                <span className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                  Social Login
                </span>
                <div className="h-px flex-1 bg-[var(--border-subtle)]" />
              </div>

              <div className="grid grid-cols-2 gap-2">
                {providers.google && (
                  <a
                    href={`${apiBase}/api/auth/oauth/google?next=${encodeURIComponent(params.get("next") || "/dashboard")}`}
                    className="inline-flex h-9 items-center justify-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] px-3 text-xs font-medium text-[var(--text-primary)] transition hover:bg-[var(--bg-muted)]"
                  >
                    <svg className="h-3.5 w-3.5" viewBox="0 0 24 24">
                      <path
                        fill="#EA4335"
                        d="M12 5c1.6 0 3 .6 4.1 1.6l3.1-3.1C17.3 1.7 14.8 1 12 1 7.4 1 3.5 3.6 1.6 7.4l3.6 2.8C6 7.4 8.8 5 12 5z"
                      />
                      <path
                        fill="#4285F4"
                        d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5c-.3 1.5-1.1 2.8-2.4 3.6l3.7 2.9c2.2-2 3.7-5 3.7-8.7z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.2 14.8c-.2-.8-.4-1.8-.4-2.8s.2-2 .4-2.8L1.6 6.4C.6 8.1 0 10 0 12s.6 3.9 1.6 5.6l3.6-2.8z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 23c3.2 0 6-1.1 8-2.9l-3.7-2.9c-1.1.7-2.5 1.2-4.3 1.2-3.2 0-6-2.1-7-5l-3.6 2.8C3.5 20.4 7.4 23 12 23z"
                      />
                    </svg>
                    Google
                  </a>
                )}
                {providers.github && (
                  <a
                    href={`${apiBase}/api/auth/oauth/github?next=${encodeURIComponent(params.get("next") || "/dashboard")}`}
                    className="inline-flex h-9 items-center justify-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-app)] px-3 text-xs font-medium text-[var(--text-primary)] transition hover:bg-[var(--bg-muted)]"
                  >
                    <Github className="h-3.5 w-3.5" />
                    GitHub
                  </a>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[var(--bg-app)]" />}>
      <LoginContent />
    </Suspense>
  );
}
