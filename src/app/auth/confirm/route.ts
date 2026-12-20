
import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";

import { ensureCustomerProfile } from "@/lib/data/customers";
import { safeRedirectPath } from "@/lib/redirects";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const redirectOrigin = process.env.SITE_URL || request.nextUrl.origin;
  const code = searchParams.get("code");
  const flowId = searchParams.get("sb_flow_id");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const flow = searchParams.get("flow");
  const next = safeRedirectPath(searchParams.get("next"));

  const supabase = await createClient();
  let verified = false;

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(
      code,
      flowId ? { flowId } : undefined,
    );

    verified = !error;
  } else if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({
      type,
      token_hash: tokenHash,
    });

    verified = !error;
  }

  if (verified) {
    if (flow === "oauth") {
      const { data: isAdmin, error: adminError } =
        await supabase.rpc("is_admin");

      if (adminError) {
        console.error("[auth/confirm] Admin check failed:", adminError);
        await supabase.auth.signOut({ scope: "local" });

        return NextResponse.redirect(
          new URL("/sign-in?error=oauth-failed", redirectOrigin),
        );
      }

      if (isAdmin) {
        return NextResponse.redirect(
          new URL("/owner/today", redirectOrigin),
        );
      }

      const customerId = await ensureCustomerProfile();

      if (!customerId) {
        const profileUrl = new URL("/complete-profile", redirectOrigin);
        profileUrl.searchParams.set("next", next);

        return NextResponse.redirect(profileUrl);
      }
    } else {
      // Repairs profiles for accounts created before the signup trigger existed.
      await ensureCustomerProfile();
    }

    return NextResponse.redirect(new URL(next, redirectOrigin));
  }

  const error = flow === "oauth" ? "oauth-failed" : "confirmation-failed";
  const signInUrl = new URL("/sign-in", redirectOrigin);
  signInUrl.searchParams.set("error", error);
  signInUrl.searchParams.set("next", next);

  return NextResponse.redirect(signInUrl);
}
