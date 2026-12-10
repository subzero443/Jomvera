import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getCreatorDashboard } from "@/lib/creator-rank/service";

export async function GET() {
  try {
    let viewerId: string | null = null;
    try {
      const supabase = await createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      viewerId = user?.id ?? null;
    } catch {
      viewerId = null;
    }

    const dashboard = await getCreatorDashboard(viewerId);

    return NextResponse.json(dashboard, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (err: unknown) {
    const message =
      err instanceof Error
        ? err.message
        : "Failed to load CreatorRank dashboard";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
