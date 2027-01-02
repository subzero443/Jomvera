import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { AI_PLANS, AI_TIER_CARD_ORDER } from "@/lib/ai/plans";
import { getUserAiPlanStatus } from "@/lib/ai/entitlements";

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    const plans = AI_TIER_CARD_ORDER.map((id) => AI_PLANS[id]);
    const sprintPass = AI_PLANS.AI_SPRINT_7D;

    if (!user) {
      return NextResponse.json(
        {
          authenticated: false,
          status: null,
          plans,
          sprintPass,
        },
        { headers: { "Cache-Control": "no-store" } }
      );
    }

    const status = await getUserAiPlanStatus(user.id);
    return NextResponse.json(
      {
        authenticated: true,
        email: user.email || null,
        status,
        plans,
        sprintPass,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err: unknown) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Unable to load AI plan status.",
      },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
