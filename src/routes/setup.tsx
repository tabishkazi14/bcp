import { useQuery } from "@tanstack/react-query";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState, type FormEvent } from "react";

import { AuthFrame, FormMessage } from "@/components/app/auth-frame";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { createFirstAdmin } from "@/lib/admin.functions";
import { markSession, rememberChoice } from "@/lib/session";

export const Route = createFileRoute("/setup")({
  head: () => ({
    meta: [
      { title: "First-time setup · BIA Annual Review" },
      { name: "description", content: "Create the first System Administrator account for the BIA application." },
      { property: "og:title", content: "First-time setup · BIA Annual Review" },
      { property: "og:description", content: "Create the first System Administrator account for the BIA application." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: SetupPage,
});

function SetupPage() {
  const navigate = useNavigate();
  const create = useServerFn(createFirstAdmin);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const adminExists = useQuery({
    queryKey: ["admin-exists"],
    queryFn: async () => {
      const { data, error: e } = await supabase.rpc("admin_exists");
      if (e) throw new Error(e.message);
      return data;
    },
  });

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < 10) return setError("Use at least 10 characters for the password.");
    if (password !== confirm) return setError("The two passwords do not match.");
    setBusy(true);
    try {
      const res = await create({ data: { fullName, email: email.trim(), password } });
      if (res.error) {
        setBusy(false);
        return setError(res.error);
      }
      const signIn = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (signIn.error) {
        setBusy(false);
        return setError("The account was created. Please sign in from the sign-in page.");
      }
      rememberChoice(true);
      markSession();
      void navigate({ to: "/admin", replace: true });
    } catch {
      setBusy(false);
      setError("The account could not be created. Check the details and try again.");
    }
  };

  if (adminExists.data === true) {
    return (
      <AuthFrame title="Setup is complete" intro="An administrator account already exists for this application.">
        <Link to="/auth" className="text-sm font-medium text-primary hover:underline">
          Go to sign in
        </Link>
      </AuthFrame>
    );
  }

  return (
    <AuthFrame
      title="Create the first administrator"
      intro="This one-time step creates the System Administrator who will add every other user."
    >
      <form onSubmit={submit} className="space-y-4">
        {error ? <FormMessage tone="error">{error}</FormMessage> : null}
        <div className="space-y-1.5">
          <Label htmlFor="setup-name">Full name</Label>
          <Input id="setup-name" required value={fullName} onChange={(e) => setFullName(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="setup-email">Corporate Email ID</Label>
          <Input
            id="setup-email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="setup-password">Password</Label>
          <Input
            id="setup-password"
            type="password"
            autoComplete="new-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="setup-confirm">Confirm password</Label>
          <Input
            id="setup-confirm"
            type="password"
            autoComplete="new-password"
            required
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
          />
        </div>
        <Button type="submit" className="w-full" disabled={busy || adminExists.isPending}>
          {busy ? "Creating…" : "Create administrator account"}
        </Button>
      </form>
    </AuthFrame>
  );
}
