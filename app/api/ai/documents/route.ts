import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { validateUploadedFileBytes } from "@/lib/opportunities/validators";
import { enforceAiRateLimit } from "@/lib/opportunities/rate-limit";
import { getUserAiPlanStatus } from "@/lib/ai/entitlements";
import { callGeminiJson } from "@/lib/opportunities/gemini-client";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" };
const BUCKET = "student-documents";
const VALID_DOC_TYPES = new Set([
  "transcript",
  "cv",
  "statement",
  "sop",
  "motivation_letter",
  "essay",
  "certificate",
  "guideline",
  "recommendation",
  "other",
]);

interface DocAnalysisPayload {
  summary: string;
  extractedFacts: string[];
  requirementsFound: string[];
  missingDocs: string[];
  recommendations: string[];
}

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authErr,
    } = await supabase.auth.getUser();
    if (authErr || !user) {
      return NextResponse.json(
        { authenticated: false, documents: [] },
        { headers: NO_STORE_HEADERS }
      );
    }

    const admin = createAdminClient();
    const { data, error } = await admin
      .from("application_documents")
      .select(
        "id, application_id, doc_type, file_name, storage_path, mime_type, size_bytes, extracted_json, ai_review_json, missing_docs, created_at"
      )
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(40);

    if (error) {
      return NextResponse.json(
        { error: error.message },
        { status: 500, headers: NO_STORE_HEADERS }
      );
    }

    // Issue short-lived signed URLs (10 min) so private files are never exposed publicly
    const documents = await Promise.all(
      (data || []).map(async (row) => {
        const { data: signed } = await admin.storage
          .from(BUCKET)
          .createSignedUrl(String(row.storage_path), 600);
        return {
          id: row.id,
          applicationId: row.application_id,
          docType: row.doc_type,
          fileName: row.file_name,
          mimeType: row.mime_type,
          sizeBytes: row.size_bytes,
          extracted: row.extracted_json || {},
          review: row.ai_review_json || {},
          missingDocs: Array.isArray(row.missing_docs) ? row.missing_docs : [],
          downloadUrl: signed?.signedUrl || null,
          createdAt: row.created_at,
        };
      })
    );

    return NextResponse.json(
      { authenticated: true, documents },
      { headers: NO_STORE_HEADERS }
    );
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Unable to load documents." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authErr,
    } = await supabase.auth.getUser();
    if (authErr || !user) {
      return NextResponse.json(
        { error: "Please sign in to upload private documents." },
        { status: 401, headers: NO_STORE_HEADERS }
      );
    }

    const limited = await enforceAiRateLimit({
      request,
      routeKey: "ai-vault-upload",
      userId: user.id,
      maxHits: 12,
      windowSeconds: 60,
    });
    if (limited) return limited;

    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Please select a document file to upload." },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const rawDocType = String(formData.get("docType") || "other").toLowerCase();
    const docType = VALID_DOC_TYPES.has(rawDocType) ? rawDocType : "other";
    const applicationIdRaw = String(formData.get("applicationId") || "").trim();
    const applicationId = /^[0-9a-f-]{36}$/i.test(applicationIdRaw)
      ? applicationIdRaw
      : null;

    const buffer = Buffer.from(await file.arrayBuffer());
    const validated = validateUploadedFileBytes({
      buffer,
      claimedMime: file.type || "",
      fileName: file.name || "document",
    });
    if (!validated.ok) {
      return NextResponse.json(
        { error: validated.error },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const storagePath = `${user.id}/${randomUUID()}-${validated.safeName.replace(/\s+/g, "_")}`;
    const admin = createAdminClient();
    const planStatus = await getUserAiPlanStatus(user.id);
    if (planStatus.usage.vaultDocs >= planStatus.limits.vaultFilesMax) {
      return NextResponse.json(
        {
          error: `Your ${planStatus.planName} Vault limit (${planStatus.limits.vaultFilesMax} files) is full. Upgrade to Basic (15 files · ₦2,000/mo) or Premium (50 files · ₦4,000/mo).`,
          code: "AI_QUOTA_EXCEEDED",
          upgradeUrl: "/pricing",
          vaultDocs: planStatus.usage.vaultDocs,
          vaultFilesMax: planStatus.limits.vaultFilesMax,
        },
        { status: 402, headers: NO_STORE_HEADERS }
      );
    }

    const { error: uploadErr } = await admin.storage
      .from(BUCKET)
      .upload(storagePath, buffer, {
        contentType: validated.resolvedMime,
        upsert: false,
      });

    if (uploadErr) {
      return NextResponse.json(
        { error: uploadErr.message },
        { status: 500, headers: NO_STORE_HEADERS }
      );
    }

    // Run Gemini Vision/Document extraction strictly server-side
    const prompt = [
      `Analyze this student's uploaded ${docType} document ("${validated.safeName}").`,
      validated.resolvedMime === "text/plain"
        ? `Document content:\n${buffer.toString("utf8").slice(0, 10000)}`
        : "",
      "Extract ONLY factual information actually visible in the file. Never fabricate grades, dates, or achievements.",
      'Return ONLY valid JSON: {"summary":"1-2 sentence overview","extractedFacts":["fact 1","fact 2"],"requirementsFound":["requirement if guideline doc"],"missingDocs":["missing supporting document or detail"],"recommendations":["actionable improvement"]}',
    ]
      .filter(Boolean)
      .join("\n\n");

    const aiRes = await callGeminiJson<DocAnalysisPayload>(prompt, {
      temperature: 0.2,
      timeoutMs: 25000,
      inlinePdfBase64:
        validated.resolvedMime === "text/plain"
          ? undefined
          : buffer.toString("base64"),
      inlineMimeType:
        validated.resolvedMime === "text/plain"
          ? undefined
          : validated.resolvedMime,
    });

    const analysis: DocAnalysisPayload = aiRes?.data || {
      summary: `${validated.safeName} was securely saved to your private Jomvera document vault.`,
      extractedFacts: [],
      requirementsFound: [],
      missingDocs: [],
      recommendations: [
        "Verify that names, dates, and CGPA match your official academic records before submitting.",
      ],
    };

    const { data: inserted, error: dbErr } = await admin
      .from("application_documents")
      .insert({
        user_id: user.id,
        application_id: applicationId,
        doc_type: docType,
        file_name: validated.safeName,
        storage_path: storagePath,
        mime_type: validated.resolvedMime,
        size_bytes: buffer.length,
        extracted_json: {
          extractedFacts: analysis.extractedFacts || [],
          requirementsFound: analysis.requirementsFound || [],
        },
        ai_review_json: {
          summary: analysis.summary || "",
          recommendations: analysis.recommendations || [],
        },
        missing_docs: Array.isArray(analysis.missingDocs)
          ? analysis.missingDocs.slice(0, 10)
          : [],
      })
      .select("*")
      .single();

    if (dbErr) {
      await admin.storage.from(BUCKET).remove([storagePath]);
      return NextResponse.json(
        { error: dbErr.message },
        { status: 500, headers: NO_STORE_HEADERS }
      );
    }

    const { data: signed } = await admin.storage
      .from(BUCKET)
      .createSignedUrl(storagePath, 600);

    return NextResponse.json(
      {
        ok: true,
        document: {
          id: inserted.id,
          applicationId: inserted.application_id,
          docType: inserted.doc_type,
          fileName: inserted.file_name,
          mimeType: inserted.mime_type,
          sizeBytes: inserted.size_bytes,
          extracted: inserted.extracted_json,
          review: inserted.ai_review_json,
          missingDocs: inserted.missing_docs || [],
          downloadUrl: signed?.signedUrl || null,
          createdAt: inserted.created_at,
        },
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Upload failed." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authErr,
    } = await supabase.auth.getUser();
    if (authErr || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: NO_STORE_HEADERS });
    }

    const id = request.nextUrl.searchParams.get("id") || "";
    if (!/^[0-9a-f-]{36}$/i.test(id)) {
      return NextResponse.json({ error: "Invalid document ID." }, { status: 400, headers: NO_STORE_HEADERS });
    }

    const admin = createAdminClient();
    const { data: row } = await admin
      .from("application_documents")
      .select("id, storage_path")
      .eq("id", id)
      .eq("user_id", user.id)
      .maybeSingle();

    if (!row) {
      return NextResponse.json({ error: "Document not found." }, { status: 404, headers: NO_STORE_HEADERS });
    }

    await admin.storage.from(BUCKET).remove([String(row.storage_path)]);
    await admin
      .from("application_documents")
      .delete()
      .eq("id", id)
      .eq("user_id", user.id);

    return NextResponse.json({ ok: true }, { headers: NO_STORE_HEADERS });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Unable to delete document." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
