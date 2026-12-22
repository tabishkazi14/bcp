import { useQueryClient } from "@tanstack/react-query";
import { Outlet, createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";

import { AppShell } from "@/components/app/app-shell";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { accessQuery } from "@/lib/db";
import { SESSION_TIMEOUT_MINUTES, beginSession, idleFor, signOutEverywhere, touchActivity } from "@/lib/session";

// Signed-in area. The session lives in the browser, so this subtree renders client-side only.
export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ context }) => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/auth" });
    const access = await context.queryClient.fetchQuery(accessQuery(data.user.id));
    return { access };
  },
  component: AuthenticatedLayout,
});

function AuthenticatedLayout() {
  const { access } = Route.useRouteContext();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  // Remember-me and inactivity timeout.
  useEffect(() => {
    let stopped = false;
    const leave = async (reason: "timeout" | "expired") => {
      if (stopped) return;
      stopped = true;
      await signOutEverywhere(queryClient, reason === "timeout" ? "session_timeout" : null);
      void navigate({ to: "/auth", search: { reason }, replace: true });
    };
    void beginSession().then((resumed) => {
      if (!resumed) void leave("expired");
    });

    let last = 0;
    const onActivity = () => {
      const now = Date.now();
      if (idleFor() > SESSION_TIMEOUT_MINUTES * 60_000) { void leave("timeout"); return; }
      if (now - last > 5_000) {
        last = now;
        touchActivity();
      }
    };
    const events = ["pointerdown", "keydown", "scroll", "pointermove"] as const;
    events.forEach((e) => window.addEventListener(e, onActivity, { passive: true }));
    const timer = window.setInterval(() => {
      if (idleFor() > SESSION_TIMEOUT_MINUTES * 60_000) void leave("timeout");
    }, 20_000);
    return () => {
      stopped = true;
      events.forEach((e) => window.removeEventListener(e, onActivity));
      window.clearInterval(timer);
    };
  }, [queryClient, navigate]);

  if (!access.active || access.roles.length === 0) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4">
        <div className="max-w-md rounded-lg border bg-card p-8 text-center shadow-xs">
          <h1 className="font-display text-2xl font-semibold">Your account has no access yet</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {access.profile?.email ? `${access.profile.email} is` : "This account is"} not active or has no
            role assigned. Ask your System Administrator to activate it.
          </p>
          <Button
            className="mt-6"
            onClick={() =>
              void signOutEverywhere(queryClient, "logout").then(() => navigate({ to: "/auth", replace: true }))
            }
          >
            Log out
          </Button>
        </div>
      </div>
    );
  }

  return (
    <AppShell access={access}>
      <Outlet />
    </AppShell>
  );
}
