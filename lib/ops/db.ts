import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createServiceSupabaseClient, isServiceRoleConfigured } from "@/lib/supabase/service";
import type { OpsAuthContext } from "./types";

export async function getOpsDb(context: OpsAuthContext): Promise<SupabaseClient> {
  if (context.source === "device") {
    if (!isServiceRoleConfigured()) {
      throw new Error("SUPABASE_SERVICE_ROLE_KEY is required for handheld uploads.");
    }
    return createServiceSupabaseClient();
  }
  return createServerSupabaseClient();
}
