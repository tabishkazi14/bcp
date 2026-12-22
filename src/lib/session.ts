import type { QueryClient } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import { rpc } from "@/lib/db";

/** Minutes without activity before a signed-in user is signed out. */
export const SESSION_TIMEOUT_MINUTES = 30;

const REMEMBER_KEY = "bia-remember";
const SESSION_KEY = "bia-session";
const ACTIVITY_KEY = "bia-last-activity";

export function rememberChoice(remember: boolean) {
  localStorage.setItem(REMEMBER_KEY, remember ? "1" : "0");
}

export function touchActivity() {
  localStorage.setItem(ACTIVITY_KEY, String(Date.now()));
}

export function idleFor(): number {
  const last = Number(localStorage.getItem(ACTIVITY_KEY) ?? 0);
  return last ? Date.now() - last : 0;
}

/**
 * Runs once per browser session after sign-in. Returns false when the previous
 * session must not be resumed (the user did not tick "Remember me").
 */
export async function beginSession(): Promise<boolean> {
  if (sessionStorage.getItem(SESSION_KEY)) return true;
  if (idleFor() > SESSION_TIMEOUT_MINUTES * 60_000) return false;
  if (localStorage.getItem(REMEMBER_KEY) === "0") return false;
  markSession();
  await rpc("log_event", { _action: "login" }).catch(() => undefined);
  return true;
}

export function markSession() {
  sessionStorage.setItem(SESSION_KEY, "1");
  touchActivity();
}

export async function signOutEverywhere(queryClient: QueryClient, event: "logout" | "session_timeout" | null) {
  if (event) await rpc("log_event", { _action: event }).catch(() => undefined);
  await queryClient.cancelQueries();
  queryClient.clear();
  sessionStorage.removeItem(SESSION_KEY);
  localStorage.removeItem(ACTIVITY_KEY);
  await supabase.auth.signOut();
}
