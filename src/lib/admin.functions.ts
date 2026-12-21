import { createServerFn } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const password = z.string().min(10, "Use at least 10 characters.").max(72);

const createUserInput = z.object({
  email: z.email().max(254),
  fullName: z.string().trim().min(1).max(120),
  password: password.optional(),
});

type CreateResult = { userId: string; invited: boolean; error: null } | { userId: null; invited: false; error: string };

/** Creates a sign-in account. Only a System Administrator may call it. */
export const createUserAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => createUserInput.parse(d))
  .handler(async ({ data, context }): Promise<CreateResult> => {
    const check = await context.supabase.rpc("has_role", { _uid: context.userId, _role: "system_admin" });
    if (check.error || check.data !== true) {
      return { userId: null, invited: false, error: "Only a System Administrator can create users." };
    }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const email = data.email.toLowerCase();
    const meta = { full_name: data.fullName };
    if (data.password) {
      const res = await supabaseAdmin.auth.admin.createUser({
        email,
        password: data.password,
        email_confirm: true,
        user_metadata: meta,
      });
      if (res.error || !res.data.user) {
        console.error("createUser failed", res.error?.message);
        return { userId: null, invited: false, error: accountError(res.error?.message) };
      }
      return { userId: res.data.user.id, invited: false, error: null };
    }
    const origin = getRequestHeader("origin");
    const res = await supabaseAdmin.auth.admin.inviteUserByEmail(email, {
      data: meta,
      ...(origin ? { redirectTo: `${origin}/reset-password` } : {}),
    });
    if (res.error || !res.data.user) {
      console.error("invite failed", res.error?.message);
      return { userId: null, invited: false, error: accountError(res.error?.message) };
    }
    return { userId: res.data.user.id, invited: true, error: null };
  });

function accountError(message: string | undefined): string {
  if (message && /already|registered|exists/i.test(message)) return "An account with this email already exists.";
  if (message && /password/i.test(message)) return "That password is not strong enough. Choose a longer one.";
  return "The account could not be created. Please try again.";
}

const setupInput = z.object({
  email: z.email().max(254),
  fullName: z.string().trim().min(1).max(120),
  password,
});

/**
 * First-time setup: creates the first System Administrator. It refuses to run
 * once any administrator exists, so it cannot be used to gain access later.
 */
export const createFirstAdmin = createServerFn({ method: "POST" })
  .inputValidator((d) => setupInput.parse(d))
  .handler(async ({ data }): Promise<{ error: string | null }> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const existing = await supabaseAdmin
      .from("user_roles")
      .select("user_id", { count: "exact", head: true })
      .eq("role", "system_admin");
    if (existing.error) return { error: "Setup could not be checked. Please try again." };
    if ((existing.count ?? 0) > 0) return { error: "An administrator already exists. Please sign in." };

    const created = await supabaseAdmin.auth.admin.createUser({
      email: data.email.toLowerCase(),
      password: data.password,
      email_confirm: true,
      user_metadata: { full_name: data.fullName },
    });
    if (created.error || !created.data.user) {
      console.error("first admin failed", created.error?.message);
      return { error: accountError(created.error?.message) };
    }
    const id = created.data.user.id;
    const profile = await supabaseAdmin
      .from("profiles")
      .update({ status: "active", full_name: data.fullName })
      .eq("id", id);
    const role = await supabaseAdmin.from("user_roles").insert({ user_id: id, role: "system_admin" });
    if (profile.error || role.error) {
      console.error("first admin role failed", profile.error?.message, role.error?.message);
      return { error: "The administrator account could not be completed. Please try again." };
    }
    await supabaseAdmin.from("audit_logs").insert({
      actor_id: id,
      actor_name: data.fullName,
      action: "First administrator created",
      entity: data.email.toLowerCase(),
    });
    return { error: null };
  });
