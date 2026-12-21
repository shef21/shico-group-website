import { NextResponse } from "next/server";

export function jsonError(
  status: number,
  message: string,
  extra?: Record<string, unknown>
) {
  return NextResponse.json(
    extra ? { error: message, ...extra } : { error: message },
    { status }
  );
}

export function jsonOk(data: unknown, status = 200) {
  return NextResponse.json(data, { status });
}

export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try {
    return new URL(origin).origin === new URL(request.url).origin;
  } catch {
    return false;
  }
}

export function attachmentDisposition(filename: string): string {
  const ascii = filename.replace(/[^\w.\- ()]/g, "_").replace(/["\r\n]/g, "").slice(0, 120);
  const safe = ascii || "download";
  return `attachment; filename="${safe}"`;
}
