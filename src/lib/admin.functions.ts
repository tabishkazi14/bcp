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
