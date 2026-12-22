import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";

import { AuthFrame, FormMessage } from "@/components/app/auth-frame";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { markSession, rememberChoice } from "@/lib/session";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Set your password · BIA Annual Review" },
      { name: "description", content: "Choose a new password for your BIA application account." },
      { property: "og:title", content: "Set your password · BIA Annual Review" },
      { property: "og:description", content: "Choose a new password for your BIA application account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const navigate = useNavigate();
  const [ready, setReady] = useState<boolean | null>(null);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // The emailed link signs the user in for this page only; wait for that session.
  useEffect(() => {
    const params = new URLSearchParams(window.location.hash.slice(1));
    const type = params.get("type");
    if (type && type !== "recovery" && type !== "invite") { setReady(false); return; }
    let tries = 0;
    let timer = 0;
    const check = () => {
      void supabase.auth.getSession().then(({ data }) => {
        if (data.session) return setReady(true);
        tries += 1;
        if (tries >= 8) return setReady(false);
        timer = window.setTimeout(check, 500);
      });
    };
    check();
    return () => window.clearTimeout(timer);
  }, []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < 10) return setError("Use at least 10 characters.");
    if (password !== confirm) return setError("The two passwords do not match.");
    setBusy(true);
    const res = await supabase.auth.updateUser({ password });
    if (res.error) {
      setBusy(false);
      return setError("The password could not be saved. Choose a different one or request a new link.");
    }
    rememberChoice(true);
    markSession();
    void navigate({ to: "/workspace", replace: true });
  };

  return (
    <AuthFrame title="Set your password" intro="Choose a password of at least 10 characters.">
      {ready === false ? (
        <FormMessage tone="error">
          This link is not valid or has expired. Open the latest link from your email, or ask for a new one from
          the sign-in page.
        </FormMessage>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          {error ? <FormMessage tone="error">{error}</FormMessage> : null}
          <div className="space-y-1.5">
            <Label htmlFor="new-password">New password</Label>
            <Input
              id="new-password"
              type="password"
              autoComplete="new-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="confirm-password">Confirm new password</Label>
            <Input
              id="confirm-password"
              type="password"
              autoComplete="new-password"
              required
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
            />
          </div>
          <Button type="submit" className="w-full" disabled={busy || ready !== true}>
            {busy ? "Saving…" : ready === null ? "Checking your link…" : "Save password"}
          </Button>
        </form>
      )}
    </AuthFrame>
  );
}
