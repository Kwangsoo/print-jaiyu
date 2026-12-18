import { NextResponse } from "next/server";
import { safeNextPath } from "@/lib/safe-next";
import { refreshSession } from "@/lib/session";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const next = safeNextPath(url.searchParams.get("next"), "/account");
  const user = await refreshSession();
  if (!user) {
    return NextResponse.redirect(new URL(`/login?next=${encodeURIComponent(next)}`, url.origin));
  }

  return NextResponse.redirect(new URL(next, url.origin));
}
