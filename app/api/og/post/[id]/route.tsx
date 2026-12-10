import { ImageResponse } from "next/og";
import { NextRequest } from "next/server";
import { getPublicPostForMetadata } from "@/lib/posts/public-post";
import { getJomveraDomainLabel } from "@/lib/posts/share-utils";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(_request: NextRequest, { params }: RouteContext) {
  const { id } = await params;
  const result = await getPublicPostForMetadata(id);
  const domain = getJomveraDomainLabel();

  if (result.status !== "ok") {
    return new ImageResponse(
      (
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            background: "#111827",
            color: "#FFFFFF",
            padding: "64px",
            fontFamily: "sans-serif",
          }}
        >
          <div style={{ display: "flex", alignItems: "center" }}>
            <span style={{ fontSize: "38px", fontWeight: 900, color: "#FCBC0C" }}>
              Jom
            </span>
            <span style={{ fontSize: "38px", fontWeight: 900, color: "#FFFFFF" }}>
              vera.
            </span>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
            <div style={{ fontSize: "48px", fontWeight: 900, lineHeight: 1.15 }}>
              Campus content, creators &amp; opportunities.
            </div>
            <div style={{ fontSize: "24px", color: "#9CA3AF" }}>
              Discover posts, scholarships, internships, and local businesses on{" "}
              {domain}.
            </div>
          </div>

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              borderTop: "1px solid rgba(255,255,255,0.15)",
              paddingTop: "24px",
              fontSize: "22px",
              color: "#FCBC0C",
              fontWeight: 700,
            }}
          >
            <span>{domain}</span>
            <span>Discover more and Connect</span>
          </div>
        </div>
      ),
      { width: 1200, height: 630 }
    );
  }

  const { post } = result;
  const trimmedCaption =
    post.caption.length > 210
      ? `${post.caption.slice(0, 207).trim()}...`
      : post.caption;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#FAFAF8",
          padding: "56px 64px",
          fontFamily: "sans-serif",
          borderTop: "14px solid #FCBC0C",
        }}
      >
        {/* Creator Header */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "18px" }}>
            <div
              style={{
                width: "64px",
                height: "64px",
                borderRadius: "999px",
                background: "#111827",
                color: "#FCBC0C",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "28px",
                fontWeight: 900,
              }}
            >
              {(post.authorName || "J").slice(0, 1).toUpperCase()}
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <div
                style={{
                  fontSize: "28px",
                  fontWeight: 900,
                  color: "#111827",
                }}
              >
                {post.authorName}
              </div>
              <div
                style={{
                  fontSize: "21px",
                  fontWeight: 600,
                  color: "#6B7280",
                }}
              >
                @{post.authorHandle}
                {post.authorCampus ? ` · ${post.authorCampus}` : ""}
              </div>
            </div>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "10px",
              background: "#111827",
              color: "#FFFFFF",
              padding: "10px 22px",
              borderRadius: "999px",
              fontSize: "20px",
              fontWeight: 800,
            }}
          >
            <span style={{ color: "#FCBC0C" }}>●</span>
            <span>Jomvera</span>
          </div>
        </div>

        {/* Post Caption */}
        <div
          style={{
            fontSize: trimmedCaption.length > 130 ? "34px" : "42px",
            fontWeight: 700,
            color: "#111827",
            lineHeight: 1.32,
            marginTop: "24px",
            marginBottom: "24px",
            display: "flex",
          }}
        >
          {trimmedCaption}
        </div>

        {/* Subtle Footer */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderTop: "2px solid #E5E7EB",
            paddingTop: "22px",
          }}
        >
          <div style={{ fontSize: "20px", fontWeight: 700, color: "#6B7280" }}>
            Shared from @{post.authorHandle} on Jomvera
          </div>
          <div style={{ fontSize: "22px", fontWeight: 900, color: "#111827" }}>
            {domain}
          </div>
        </div>
      </div>
    ),
    { width: 1200, height: 630 }
  );
}
