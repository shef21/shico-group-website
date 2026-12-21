import { type NextRequest } from "next/server";
import { updateOpsSession } from "@/lib/supabase/middleware";

export async function middleware(request: NextRequest) {
  return updateOpsSession(request);
}

export const config = {
  matcher: ["/ops/:path*", "/api/ops/:path*"],
};
