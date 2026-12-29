import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" };
const MAX_IMAGE_BYTES = 3 * 1024 * 1024; // 3 MB
const ALLOWED_MIME: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
};

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json(
      { error: "Please sign in to upload images." },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file");
    const rawKind = String(formData.get("kind") || "cover");
    const kind = rawKind === "logo" ? "logo" : "cover";

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Select an image file (PNG, JPG, or WEBP)." },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const ext = ALLOWED_MIME[file.type];
    if (!ext) {
      return NextResponse.json(
        { error: "Only PNG, JPG, and WEBP images are supported." },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    if (file.size <= 0 || file.size > MAX_IMAGE_BYTES) {
      return NextResponse.json(
        { error: "Image must be 3 MB or smaller." },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    const storagePath = `${user.id}/${kind}-${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 8)}.${ext}`;

    const admin = createAdminClient();
    const { error: uploadErr } = await admin.storage
      .from("partner-media")
      .upload(storagePath, bytes, {
        contentType: file.type,
        upsert: false,
      });

    if (uploadErr) {
      return NextResponse.json(
        { error: uploadErr.message },
        { status: 500, headers: NO_STORE_HEADERS }
      );
    }

    const { data: publicUrlData } = admin.storage
      .from("partner-media")
      .getPublicUrl(storagePath);

    return NextResponse.json(
      { ok: true, kind, url: publicUrlData.publicUrl },
      { headers: NO_STORE_HEADERS }
    );
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Upload failed." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
