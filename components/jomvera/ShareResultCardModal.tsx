"use client";

import React, { useEffect, useRef, useState } from "react";
import { Check, Copy, Download, Share2, X } from "lucide-react";

export interface ShareCardPayload {
  kind: "match" | "quiz";
  badge: string;
  headline: string;
  metric: string;
  subtext: string;
  shareCaption: string;
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines.slice(0, 3);
}

function drawShareCard(canvas: HTMLCanvasElement, payload: ShareCardPayload) {
  const size = 1080;
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  // Obsidian-to-deep-amber editorial backdrop
  const bg = ctx.createLinearGradient(0, 0, size, size);
  bg.addColorStop(0, "#0A0A0D");
  bg.addColorStop(0.6, "#14120C");
  bg.addColorStop(1, "#261E07");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  // Subtle ambient gold glow
  const glow = ctx.createRadialGradient(880, 180, 40, 880, 180, 420);
  glow.addColorStop(0, "rgba(252, 188, 12, 0.25)");
  glow.addColorStop(1, "rgba(252, 188, 12, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, size, size);

  // Outer crisp border
  ctx.strokeStyle = "rgba(252, 188, 12, 0.35)";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(44, 44, size - 88, size - 88, 48);
  ctx.stroke();

  // Top-left Jomvera wordmark
  ctx.font = "900 58px system-ui, -apple-system, sans-serif";
  ctx.fillStyle = "#FCBC0C";
  ctx.fillText("Jom", 96, 148);
  const jomW = ctx.measureText("Jom").width;
  ctx.fillStyle = "#FFFFFF";
  ctx.fillText("vera.", 96 + jomW, 148);

  // Top-right badge pill
  ctx.font = "800 22px system-ui, -apple-system, sans-serif";
  const badgeLabel = payload.badge.toUpperCase();
  const badgeW = ctx.measureText(badgeLabel).width + 52;
  ctx.fillStyle = "rgba(252, 188, 12, 0.16)";
  ctx.strokeStyle = "rgba(252, 188, 12, 0.6)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(size - 96 - badgeW, 100, badgeW, 56, 28);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#FCBC0C";
  ctx.fillText(badgeLabel, size - 96 - badgeW + 26, 136);

  // Hero metric circle/pill
  ctx.fillStyle = "#FCBC0C";
  ctx.beginPath();
  ctx.roundRect(96, 270, 420, 180, 38);
  ctx.fill();

  ctx.fillStyle = "#0A0A0D";
  ctx.font = "900 94px system-ui, -apple-system, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(payload.metric, 306, 392);
  ctx.textAlign = "left";

  // Headline
  ctx.fillStyle = "#FFFFFF";
  ctx.font = "900 54px system-ui, -apple-system, sans-serif";
  const headlineLines = wrapCanvasText(ctx, payload.headline, size - 192);
  let y = 550;
  for (const line of headlineLines) {
    ctx.fillText(line, 96, y);
    y += 68;
  }

  // Subtext
  ctx.fillStyle = "rgba(229, 231, 235, 0.85)";
  ctx.font = "600 32px system-ui, -apple-system, sans-serif";
  const subLines = wrapCanvasText(ctx, payload.subtext, size - 192);
  y += 18;
  for (const line of subLines) {
    ctx.fillText(line, 96, y);
    y += 46;
  }

  // Bottom divider & footer
  ctx.strokeStyle = "rgba(255, 255, 255, 0.14)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(96, 900);
  ctx.lineTo(size - 96, 900);
  ctx.stroke();

  ctx.fillStyle = "#FCBC0C";
  ctx.font = "800 28px system-ui, -apple-system, sans-serif";
  ctx.fillText("jomvera.vercel.app", 96, 962);

  ctx.fillStyle = "rgba(229, 231, 235, 0.8)";
  ctx.font = "600 24px system-ui, -apple-system, sans-serif";
  ctx.textAlign = "right";
  ctx.fillText("X: @JomveraHQ   ·   IG: @jomvera_", size - 96, 960);
  ctx.textAlign = "left";
}

export default function ShareResultCardModal({
  payload,
  onClose,
}: {
  payload: ShareCardPayload | null;
  onClose: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!payload || !canvasRef.current) return;
    drawShareCard(canvasRef.current, payload);
  }, [payload]);

  if (!payload) return null;

  const fileSlug = payload.kind === "quiz" ? "jomvera-ai-quiz-card" : "jomvera-scholarship-match";

  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement("a");
    link.download = `${fileSlug}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(payload.shareCaption);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failures on restricted contexts
    }
  };

  const handleNativeShare = async () => {
    const canvas = canvasRef.current;
    if (!canvas || typeof navigator === "undefined" || !navigator.share) {
      await handleCopy();
      return;
    }
    try {
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), "image/png")
      );
      if (blob) {
        const file = new File([blob], `${fileSlug}.png`, { type: "image/png" });
        if (navigator.canShare?.({ files: [file] })) {
          await navigator.share({
            text: payload.shareCaption,
            files: [file],
          });
          return;
        }
      }
      await navigator.share({ text: payload.shareCaption });
    } catch {
      // User cancelled share sheet
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/70 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-md rounded-3xl border border-neutral-200 bg-white p-5 shadow-2xl dark:border-neutral-800 dark:bg-[#141418]"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close share card"
          className="absolute right-4 top-4 cursor-pointer rounded-full bg-neutral-100 p-1.5 text-neutral-600 hover:bg-neutral-200 dark:bg-neutral-800 dark:text-neutral-300"
        >
          <X className="h-4 w-4" />
        </button>

        <h3 className="text-base font-black text-neutral-950 dark:text-white">
          Share Your Jomvera Card
        </h3>
        <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
          Ready for WhatsApp Status, Instagram, TikTok &amp; X (@JomveraHQ).
        </p>

        <div className="mt-4 overflow-hidden rounded-2xl border border-neutral-200 bg-neutral-950 shadow-md dark:border-neutral-800">
          <canvas
            ref={canvasRef}
            className="block h-auto w-full"
            aria-label="Shareable result card preview"
          />
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-full bg-[#FCBC0C] px-3 py-2.5 text-xs font-black text-neutral-950 hover:bg-[#eab00a]"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Save PNG</span>
          </button>
          <button
            type="button"
            onClick={() => void handleNativeShare()}
            className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-full bg-neutral-950 px-3 py-2.5 text-xs font-extrabold text-white hover:bg-neutral-800 dark:bg-white dark:text-neutral-950"
          >
            <Share2 className="h-3.5 w-3.5" />
            <span>Share</span>
          </button>
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-full border border-neutral-300 bg-white px-3 py-2.5 text-xs font-extrabold text-neutral-900 hover:border-neutral-950 dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-emerald-600" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            <span>{copied ? "Copied" : "Caption"}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
