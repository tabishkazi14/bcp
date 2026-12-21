import { useQuery } from "@tanstack/react-query";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";

import { AuthFrame, FormMessage } from "@/components/app/auth-frame";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { lovable } from "@/integrations/lovable";
import { supabase } from "@/integrations/supabase/client";
import { rpc } from "@/lib/db";
import { SESSION_TIMEOUT_MINUTES, markSession, rememberChoice } from "@/lib/session";

const DESCRIPTION = "Sign in to the Business Impact Analysis application with your corporate email.";

export const Route = createFileRoute("/auth")({
  validateSearch: (s: Record<string, unknown>): { reason?: string } => {
    const r = s["reason"];
    return typeof r === "string" ? { reason: r } : {};
  },
  head: () => ({
    meta: [
      { title: "Sign in · BIA Annual Review" },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: "Sign in · BIA Annual Review" },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

function MicrosoftLogo() {
  return (
    <svg viewBox="0 0 21 21" className="size-4" aria-hidden="true">
      <rect x="1" y="1" width="9" height="9" fill="#f25022" />
      <rect x="11" y="1" width="9" height="9" fill="#7fba00" />
      <rect x="1" y="11" width="9" height="9" fill="#00a4ef" />
      <rect x="11" y="11" width="9" height="9" fill="#ffb900" />
    </svg>
  );
}

function AuthPage() {
  const { reason } = Route.useSearch();
  const navigate = useNavigate();
  const [mode, setMode] = useState<"login" | "forgot">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const adminExists = useQuery({
    queryKey: ["admin-exists"],
    queryFn: async () => {
      const { data, error: e } = await supabase.rpc("admin_exists");
      if (e) throw new Error(e.message);
      return data;
    },
  });

  // Already signed in: go straight to the dashboard.
  useEffect(() => {
    if (reason) return;
    void supabase.auth.getSession().then(({ data }) => {
      if (data.session) void navigate({ to: "/workspace", replace: true });
    });
  }, [navigate, reason]);

  const notice =
    reason === "timeout"
      ? `You were signed out after ${SESSION_TIMEOUT_MINUTES} minutes without activity. Please sign in again.`
      : reason === "expired"
        ? "Your previous session has ended. Please sign in again."
        : null;

  const login = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setBusy(true);
    const res = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (res.error) {
      setBusy(false);
      setError("The email or password is incorrect. Check them and try again.");
      return;
    }
    rememberChoice(remember);
    markSession();
    await rpc("log_event", { _action: "login" }).catch(() => undefined);
    void navigate({ to: "/workspace", replace: true });
  };

  const sendReset = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setBusy(false);
    setInfo("If an account exists for that email, a password reset link has been sent to it.");
  };

  const microsoft = async () => {
    setError(null);
    setBusy(true);
    rememberChoice(true);
    const res = await lovable.auth.signInWithOAuth("microsoft", { redirect_uri: window.location.origin });
    if (res.error) {
      setBusy(false);
      setError("Microsoft sign-in did not complete. Only accounts created by your administrator can sign in.");
      return;
    }
    if (res.redirected) return;
    void navigate({ to: "/workspace", replace: true });
  };

  if (mode === "forgot") {
    return (
      <AuthFrame title="Reset your password" intro="Enter your corporate email and we will send you a reset link.">
        <form onSubmit={sendReset} className="space-y-4">
          {info ? <FormMessage tone="info">{info}</FormMessage> : null}
          <div className="space-y-1.5">
            <Label htmlFor="reset-email">Corporate Email ID</Label>
            <Input
              id="reset-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <Button type="submit" className="w-full" disabled={busy}>
            {busy ? "Sending…" : "Send reset link"}
          </Button>
          <button
            type="button"
            onClick={() => {
              setMode("login");
              setInfo(null);
            }}
            className="text-sm font-medium text-primary hover:underline"
          >
            Back to sign in
          </button>
        </form>
      </AuthFrame>
    );
  }

  return (
    <AuthFrame title="Sign in" intro="Use the corporate email your administrator registered for you.">
      <form onSubmit={login} className="space-y-4">
        {adminExists.data === false ? (
          <FormMessage tone="info">
            No administrator exists yet.{" "}
            <Link to="/setup" className="font-medium underline">
              Create the first administrator account
            </Link>
            .
          </FormMessage>
        ) : null}
        {notice && !error ? <FormMessage tone="info">{notice}</FormMessage> : null}
        {error ? <FormMessage tone="error">{error}</FormMessage> : null}
        <div className="space-y-1.5">
          <Label htmlFor="email">Corporate Email ID</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="password">Password</Label>
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        <div className="flex items-center justify-between gap-3">
          <label className="flex items-center gap-2 text-sm">
            <Checkbox checked={remember} onCheckedChange={(v) => setRemember(v === true)} />
            Remember me
          </label>
          <button
            type="button"
            onClick={() => {
              setMode("forgot");
              setError(null);
            }}
            className="text-sm font-medium text-primary hover:underline"
          >
            Forgot password?
          </button>
        </div>
        <Button type="submit" className="w-full" disabled={busy}>
          {busy ? "Signing in…" : "Login"}
        </Button>
        <div className="flex items-center gap-3 text-xs text-muted-foreground">
          <span className="h-px flex-1 bg-border" />
          or
          <span className="h-px flex-1 bg-border" />
        </div>
        <Button type="button" variant="outline" className="w-full" disabled={busy} onClick={() => void microsoft()}>
          <MicrosoftLogo />
          Sign in with Microsoft
        </Button>
      </form>
    </AuthFrame>
  );
}
