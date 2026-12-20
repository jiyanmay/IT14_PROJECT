import { createBrowserClient } from "@supabase/ssr";

export function createClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  console.log("Supabase environment check:", {
    hasUrl: Boolean(url),
    hasKey: Boolean(key),
    urlHost: url ? new URL(url).host : "MISSING",
  });

  return createBrowserClient(url!, key!);
}