import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getCreatorDiscovery } from "@/lib/creator-rank/service";

export async function GET(request: NextRequest) {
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

    const searchParams = request.nextUrl.searchParams;
    const campus = searchParams.get("campus") || "all";
    const category = searchParams.get("category") || "all";
    const verifiedOnly = searchParams.get("verifiedOnly") === "1";

    const result = await getCreatorDiscovery({
      viewerId,
      campus,
      category,
      verifiedOnly,
    });

    return NextResponse.json(result, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to compute CreatorRank";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
