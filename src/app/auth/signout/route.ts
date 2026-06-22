import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { createServerSupabase } from "@/lib/supabase-server";

// Signs the user out and sends them home. POST is the primary entry (form
// action); GET is provided for convenience (e.g. a plain link).
async function handleSignOut(request: NextRequest) {
  try {
    const sb = await createServerSupabase();
    await sb.auth.signOut();
  } catch {
    // Already signed out or Supabase unconfigured — fall through to redirect.
  }
  return NextResponse.redirect(new URL("/", request.url), { status: 303 });
}

export async function POST(request: NextRequest) {
  return handleSignOut(request);
}

export async function GET(request: NextRequest) {
  return handleSignOut(request);
}
