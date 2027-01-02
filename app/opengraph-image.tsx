import { ImageResponse } from "next/og";

export const alt =
  "Jomvera — Verified Scholarships. Live-Tracked.";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px",
          background:
            "radial-gradient(circle at 85% 15%, rgba(254, 240, 138, 0.28), transparent 48%), radial-gradient(circle at 12% 88%, rgba(252, 188, 12, 0.18), transparent 42%), #09090B",
          color: "#FAFAFA",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              fontSize: 54,
              fontWeight: 900,
              letterSpacing: "-0.04em",
            }}
          >
            <span style={{ color: "#F5B800" }}>Jom</span>
            <span style={{ color: "#FFFFFF" }}>vera.</span>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              padding: "10px 22px",
              borderRadius: 999,
              background: "#F5B800",
              color: "#09090B",
              fontSize: 20,
              fontWeight: 800,
            }}
          >
            Africa&apos;s AI Opportunity Pipeline
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div
            style={{
              fontSize: 58,
              fontWeight: 900,
              lineHeight: 1.08,
              letterSpacing: "-0.03em",
              color: "#FFFFFF",
              maxWidth: 980,
            }}
          >
            Verified Scholarships. Live-Tracked.
          </div>
          <div
            style={{
              fontSize: 25,
              lineHeight: 1.4,
              color: "#D4D4D8",
              maxWidth: 960,
            }}
          >
            Zero fake links, zero radio silence. Free for students — funded by
            scholarship bodies, tech companies &amp; employers reaching verified
            talent. Match by CGPA, WAEC &amp; IELTS/Duolingo, grade your A4 SOP
            with Jomvera AI, and track real provider updates.
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderTop: "1px solid rgba(255,255,255,0.14)",
            paddingTop: 28,
            fontSize: 22,
            fontWeight: 700,
            color: "#FFD23F",
          }}
        >
          <span>FUTA · UNILAG · FUOYE · UI · OAU · All Nigerian Campuses</span>
          <span style={{ color: "#A1A1AA" }}>jomvera.vercel.app</span>
        </div>
      </div>
    ),
    { ...size }
  );
}
