import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { canResetDailyCredits } from "../_shared/entitlement.ts";

Deno.serve(async (req) => {
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { "Content-Type": "application/json", "Allow": "POST" },
    });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const authorization = req.headers.get("Authorization");
    const serviceCaller = canResetDailyCredits(false, authorization, serviceRoleKey);

    let isAdmin = false;
    if (!serviceCaller && authorization) {
      const authClient = createClient(supabaseUrl, anonKey, {
        global: { headers: { Authorization: authorization } },
      });
      const { data: { user }, error: authError } = await authClient.auth.getUser();
      if (user && !authError) {
        const { data: adminResult, error: adminError } = await authClient.rpc("is_admin", { _user_id: user.id });
        isAdmin = !adminError && adminResult === true;
      }
    }

    if (!canResetDailyCredits(isAdmin, authorization, serviceRoleKey)) {
      return new Response(JSON.stringify({ error: "Administrator authorization required" }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(supabaseUrl, serviceRoleKey);

    const today = new Date().toISOString().split("T")[0];

    const { error } = await supabase
      .from("profiles")
      .update({ credits_used_today: 0, last_reset_date: today })
      .neq("last_reset_date", today);

    if (error) {
      console.error("Daily credit reset failed:", error);
      return new Response(JSON.stringify({ error: "Daily credit reset failed" }), {
        status: 500,
        headers: { "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ success: true, date: today }), {
      headers: { "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("Unexpected error:", err);
    return new Response(JSON.stringify({ error: "Internal error" }), { status: 500 });
  }
});
