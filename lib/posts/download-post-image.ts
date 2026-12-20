"use client";

import { SocialPost } from "@/lib/jomvera-social";

const SYSTEM_FONT =
  '"Nunito", -apple-system, BlinkMacSystemFont, "SF Pro Display", "Segoe UI", Roboto, Helvetica, Arial, sans-serif';

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Unable to load image: ${src}`));
    img.src = src;
  });
}

/**
 * Loads an image in an untainted CORS-safe manner for Canvas export.
 * Tries same-origin paths directly, remote URLs with CORS, and falls back
 * to Jomvera's safe same-origin image proxy (/api/media/proxy) when needed.
 */
async function loadSafeImageForCanvas(
  rawUrl: string
): Promise<HTMLImageElement> {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    throw new Error("No image URL available for download.");
  }

  // Data URLs or relative public assets are already same-origin
  if (trimmed.startsWith("data:") || trimmed.startsWith("/")) {
    return loadImageElement(trimmed);
  }

  // Try direct CORS load first; if blocked by headers, use same-origin proxy
  try {
    return await loadImageElement(trimmed);
  } catch {
    const proxyUrl = `/api/media/proxy?url=${encodeURIComponent(trimmed)}`;
    return loadImageElement(proxyUrl);
  }
}

async function tryLoadAvatar(
  rawUrl?: string
): Promise<HTMLImageElement | null> {
  if (!rawUrl) return null;
  try {
    return await loadSafeImageForCanvas(rawUrl);
  } catch {
    return null;
  }
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function isPageDarkMode(): boolean {
  return (
    typeof document !== "undefined" &&
    document.documentElement.classList.contains("dark")
  );
}

/**
 * Draws "jomvera.com" right-aligned at the bottom-right of the downloaded post.
 * Black on white background (light mode), white on black background (dark mode).
 */
function drawJomveraDomainRight(
  ctx: CanvasRenderingContext2D,
  rightX: number,
  centerY: number,
  fontSize: number,
  isDark: boolean
) {
  ctx.save();
  ctx.font = `800 ${fontSize}px ${SYSTEM_FONT}`;
  ctx.textBaseline = "middle";
  ctx.textAlign = "right";
  ctx.fillStyle = isDark ? "#FFFFFF" : "#09090B";
  ctx.fillText("jomvera.com", rightX, centerY);
  ctx.restore();
}

function drawAvatarCircle(
  ctx: CanvasRenderingContext2D,
  avatar: HTMLImageElement | null,
  fallbackLetter: string,
  cx: number,
  cy: number,
  radius: number
) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();

  if (avatar && avatar.naturalWidth > 0 && avatar.naturalHeight > 0) {
    // Center-crop square avatar preserving aspect ratio
    const minSide = Math.min(avatar.naturalWidth, avatar.naturalHeight);
    const sx = (avatar.naturalWidth - minSide) / 2;
    const sy = (avatar.naturalHeight - minSide) / 2;
    ctx.drawImage(
      avatar,
      sx,
      sy,
      minSide,
      minSide,
      cx - radius,
      cy - radius,
      radius * 2,
      radius * 2
    );
  } else {
    ctx.fillStyle = "#111827";
    ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
    ctx.fillStyle = "#FCBC0C";
    ctx.font = `800 ${Math.round(radius * 0.95)}px ${SYSTEM_FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(fallbackLetter.toUpperCase(), cx, cy + 1);
  }
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.strokeStyle = "#E5E7EB";
  ctx.lineWidth = Math.max(1.5, radius * 0.06);
  ctx.stroke();
  ctx.restore();
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines?: number
): string[] {
  const paragraphs = text.replace(/\r\n/g, "\n").split("\n");
  const lines: string[] = [];

  for (const paragraph of paragraphs) {
    const trimmed = paragraph.trim();
    if (!trimmed) {
      if (lines.length > 0 && lines[lines.length - 1] !== "") {
        lines.push("");
      }
      continue;
    }

    const words = trimmed.split(/\s+/);
    let currentLine = "";

    for (const word of words) {
      const candidate = currentLine ? `${currentLine} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth) {
        currentLine = candidate;
      } else {
        if (currentLine) {
          lines.push(currentLine);
        }
        // Break overly long single words/URLs cleanly
        if (ctx.measureText(word).width > maxWidth) {
          let chunk = "";
          for (const ch of word) {
            if (ctx.measureText(chunk + ch).width > maxWidth && chunk) {
              lines.push(chunk);
              chunk = ch;
            } else {
              chunk += ch;
            }
          }
          currentLine = chunk;
        } else {
          currentLine = word;
        }
      }
    }

    if (currentLine) {
      lines.push(currentLine);
    }
  }

  if (maxLines && lines.length > maxLines) {
    const sliced = lines.slice(0, maxLines);
    let last = sliced[maxLines - 1];
    while (last.length > 3 && ctx.measureText(`${last}…`).width > maxWidth) {
      last = last.slice(0, -1).trimEnd();
    }
    sliced[maxLines - 1] = `${last}…`;
    return sliced;
  }

  return lines;
}

function drawStyledLine(
  ctx: CanvasRenderingContext2D,
  line: string,
  x: number,
  y: number,
  defaultColor: string
) {
  const tokens = line.split(/(\s+)/);
  let cursorX = x;
  for (const token of tokens) {
    if (/^#[a-zA-Z0-9_]+$/.test(token)) {
      ctx.fillStyle = "#B47400";
    } else if (/^@[a-zA-Z0-9_]+$/.test(token)) {
      ctx.fillStyle = "#0284C7";
    } else {
      ctx.fillStyle = defaultColor;
    }
    ctx.fillText(token, cursorX, y);
    cursorX += ctx.measureText(token).width;
  }
}

function drawFooterWatermarkRow(
  ctx: CanvasRenderingContext2D,
  options: {
    canvasWidth: number;
    rowTopY: number;
    rowHeight: number;
    padX: number;
    scale: number;
    post: SocialPost;
    avatar: HTMLImageElement | null;
    isDark: boolean;
  }
) {
  const {
    canvasWidth,
    rowTopY,
    rowHeight,
    padX,
    scale,
    post,
    avatar,
    isDark,
  } = options;
  const centerY = rowTopY + rowHeight / 2;

  // Left side: Creator avatar + Display name + @username attribution (no campus name)
  const avatarRadius = Math.round(24 * scale);
  const avatarCx = padX + avatarRadius;
  drawAvatarCircle(
    ctx,
    avatar,
    post.authorName?.slice(0, 1) || post.authorHandle.slice(0, 1) || "J",
    avatarCx,
    centerY,
    avatarRadius
  );

  const textStartX = avatarCx + avatarRadius + Math.round(16 * scale);
  const nameFontSize = Math.round(23 * scale);
  const handleFontSize = Math.round(19 * scale);

  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.font = `800 ${nameFontSize}px ${SYSTEM_FONT}`;
  ctx.fillStyle = isDark ? "#FFFFFF" : "#111827";
  const maxCreatorWidth = Math.round(canvasWidth * 0.48);
  let displayName = post.authorName || `@${post.authorHandle}`;
  while (
    displayName.length > 4 &&
    ctx.measureText(displayName).width > maxCreatorWidth
  ) {
    displayName = `${displayName.slice(0, -2)}…`;
  }
  ctx.fillText(displayName, textStartX, centerY - Math.round(4 * scale));

  ctx.font = `600 ${handleFontSize}px ${SYSTEM_FONT}`;
  ctx.fillStyle = isDark ? "#A1A1AA" : "#6B7280";
  ctx.fillText(`@${post.authorHandle}`, textStartX, centerY + Math.round(21 * scale));

  // Right side: "jomvera.com" (black on white background, white on black background)
  const domainSize = Math.round(22 * scale);
  const brandTextRightX = canvasWidth - padX;
  const domainBottomY = rowTopY + rowHeight - Math.round(26 * scale);

  drawJomveraDomainRight(ctx, brandTextRightX, domainBottomY, domainSize, isDark);
}

function triggerCanvasDownload(
  canvas: HTMLCanvasElement,
  filename: string
): Promise<void> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error("Could not export downloadable image."));
          return;
        }
        const blobUrl = URL.createObjectURL(blob);
        const anchor = document.createElement("a");
        anchor.href = blobUrl;
        anchor.download = filename;
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        setTimeout(() => URL.revokeObjectURL(blobUrl), 2500);
        resolve();
      },
      "image/png",
      1.0
    );
  });
}

function sanitizeFilenameSegment(raw: string): string {
  return raw.toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 24) || "post";
}

/**
 * Generates a high-resolution downloadable PNG for an image/carousel post:
 * - Preserves the original uploaded image untouched & uncropped at its natural aspect ratio.
 * - Preserves post caption context & creator attribution below the image.
 * - Adds a subtle Yellow & Gold Jomvera footer watermark.
 */
async function generateImagePostCanvas(
  post: SocialPost,
  imageIndex = 0
): Promise<HTMLCanvasElement> {
  const imageItem = post.media[imageIndex] || post.media[0];
  if (!imageItem?.url) {
    throw new Error("No image found on this post.");
  }

  const [photo, avatar] = await Promise.all([
    loadSafeImageForCanvas(imageItem.url),
    tryLoadAvatar(post.authorAvatar),
  ]);

  const naturalW = photo.naturalWidth || 1080;
  const naturalH = photo.naturalHeight || 1080;
  const aspectRatio = naturalW / naturalH;

  // Preserve crisp high resolution & exact original aspect ratio
  const targetWidth = Math.max(1080, Math.min(1800, naturalW));
  const targetImageHeight = Math.round(targetWidth / aspectRatio);
  const scale = targetWidth / 1080;
  const padX = Math.round(44 * scale);

  // Measure optional caption strip (up to 3 crisp lines so original post content stays attached)
  const measureCanvas = document.createElement("canvas");
  const measureCtx = measureCanvas.getContext("2d");
  const captionFontSize = Math.round(25 * scale);
  const captionLineHeight = Math.round(36 * scale);
  const trimmedCaption = post.caption.trim();

  let captionLines: string[] = [];
  if (measureCtx && trimmedCaption) {
    measureCtx.font = `600 ${captionFontSize}px ${SYSTEM_FONT}`;
    captionLines = wrapTextLines(
      measureCtx,
      trimmedCaption,
      targetWidth - padX * 2,
      3
    );
  }

  const captionBlockHeight =
    captionLines.length > 0
      ? Math.round(26 * scale) +
        captionLines.length * captionLineHeight +
        Math.round(18 * scale)
      : 0;
  const footerRowHeight = Math.round(104 * scale);
  const totalHeight = targetImageHeight + captionBlockHeight + footerRowHeight;

  const canvas = document.createElement("canvas");
  canvas.width = targetWidth;
  canvas.height = totalHeight;

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas rendering is not supported in this browser.");
  }

  const isDark = isPageDarkMode();

  // Match page theme: black footer in dark mode, white footer in light mode
  ctx.fillStyle = isDark ? "#09090B" : "#FFFFFF";
  ctx.fillRect(0, 0, targetWidth, totalHeight);

  // Draw original photo at full width preserving natural aspect ratio (never cropped)
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(photo, 0, 0, targetWidth, targetImageHeight);

  // Subtle top hairline separating photo from branded footer
  ctx.fillStyle = isDark ? "#27272A" : "#E5E7EB";
  ctx.fillRect(0, targetImageHeight, targetWidth, Math.max(1, Math.round(2 * scale)));

  // Render caption lines if present
  if (captionLines.length > 0) {
    ctx.font = `600 ${captionFontSize}px ${SYSTEM_FONT}`;
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    let textY = targetImageHeight + Math.round(26 * scale) + captionFontSize;
    for (const line of captionLines) {
      drawStyledLine(ctx, line, padX, textY, isDark ? "#E4E4E7" : "#1F2937");
      textY += captionLineHeight;
    }

    // Divider between caption and attribution footer
    ctx.fillStyle = isDark ? "#27272A" : "#F3F4F6";
    ctx.fillRect(
      padX,
      targetImageHeight + captionBlockHeight - Math.round(2 * scale),
      targetWidth - padX * 2,
      Math.max(1, Math.round(1.5 * scale))
    );
  }

  drawFooterWatermarkRow(ctx, {
    canvasWidth: targetWidth,
    rowTopY: targetImageHeight + captionBlockHeight,
    rowHeight: footerRowHeight,
    padX,
    scale,
    post,
    avatar,
    isDark,
  });

  return canvas;
}

/**
 * Generates a clean, high-resolution branded PNG card for text-only posts
 * containing the post text, creator username/attribution, and Jomvera logo watermark.
 */
async function generateTextPostCanvas(
  post: SocialPost
): Promise<HTMLCanvasElement> {
  const avatar = await tryLoadAvatar(post.authorAvatar);

  const width = 1080;
  const outerPad = 56;
  const cardPadX = 64;
  const cardWidth = width - outerPad * 2;
  const textMaxWidth = cardWidth - cardPadX * 2;

  const cleanBody = post.caption.trim() || "Shared on Jomvera";
  const isShortPost = cleanBody.length <= 160;
  const bodyFontSize = isShortPost ? 44 : cleanBody.length <= 360 ? 36 : 30;
  const bodyLineHeight = Math.round(bodyFontSize * 1.44);

  const measureCanvas = document.createElement("canvas");
  const measureCtx = measureCanvas.getContext("2d");
  let bodyLines = [cleanBody];
  if (measureCtx) {
    measureCtx.font = `600 ${bodyFontSize}px ${SYSTEM_FONT}`;
    bodyLines = wrapTextLines(measureCtx, cleanBody, textMaxWidth, 18);
  }

  const headerHeight = 148;
  const bodyBlockHeight = Math.max(
    260,
    bodyLines.length * bodyLineHeight + 48
  );
  const footerHeight = 128;
  const cardHeight = headerHeight + bodyBlockHeight + footerHeight;
  const height = Math.max(1080, cardHeight + outerPad * 2);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas rendering is not supported in this browser.");
  }

  const isDark = isPageDarkMode();

  // Match page theme: black background in dark mode, warm white in light mode
  const bgGradient = ctx.createLinearGradient(0, 0, width, height);
  if (isDark) {
    bgGradient.addColorStop(0, "#09090B");
    bgGradient.addColorStop(1, "#0E0E12");
  } else {
    bgGradient.addColorStop(0, "#FAFAF8");
    bgGradient.addColorStop(1, "#F3F1EA");
  }
  ctx.fillStyle = bgGradient;
  ctx.fillRect(0, 0, width, height);

  // Subtle decorative ambient glow
  const glow = ctx.createRadialGradient(
    width * 0.88,
    height * 0.12,
    20,
    width * 0.88,
    height * 0.12,
    420
  );
  glow.addColorStop(0, isDark ? "rgba(252, 188, 12, 0.08)" : "rgba(252, 188, 12, 0.14)");
  glow.addColorStop(1, "rgba(252, 188, 12, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  // Center the editorial card vertically
  const cardX = outerPad;
  const cardY = Math.round((height - cardHeight) / 2);

  // Elevated card
  ctx.save();
  ctx.shadowColor = isDark ? "rgba(0, 0, 0, 0.55)" : "rgba(17, 24, 39, 0.08)";
  ctx.shadowBlur = 40;
  ctx.shadowOffsetY = 16;
  drawRoundedRect(ctx, cardX, cardY, cardWidth, cardHeight, 44);
  ctx.fillStyle = isDark ? "#121216" : "#FFFFFF";
  ctx.fill();
  ctx.restore();

  drawRoundedRect(ctx, cardX, cardY, cardWidth, cardHeight, 44);
  ctx.strokeStyle = isDark ? "#27272A" : "#E5E7EB";
  ctx.lineWidth = 2;
  ctx.stroke();

  // Top signature Jomvera gold bar clipped inside card
  ctx.save();
  drawRoundedRect(ctx, cardX, cardY, cardWidth, cardHeight, 44);
  ctx.clip();
  ctx.fillStyle = "#FCBC0C";
  ctx.fillRect(cardX, cardY, cardWidth, 12);
  ctx.restore();

  // Creator Header (no campus name)
  const avatarRadius = 38;
  const avatarCx = cardX + cardPadX + avatarRadius;
  const avatarCy = cardY + 86;
  drawAvatarCircle(
    ctx,
    avatar,
    post.authorName?.slice(0, 1) || post.authorHandle.slice(0, 1) || "J",
    avatarCx,
    avatarCy,
    avatarRadius
  );

  const creatorTextX = avatarCx + avatarRadius + 22;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.font = `800 32px ${SYSTEM_FONT}`;
  ctx.fillStyle = isDark ? "#FFFFFF" : "#111827";
  ctx.fillText(post.authorName || `@${post.authorHandle}`, creatorTextX, avatarCy - 4);

  ctx.font = `600 23px ${SYSTEM_FONT}`;
  ctx.fillStyle = isDark ? "#A1A1AA" : "#6B7280";
  ctx.fillText(`@${post.authorHandle}`, creatorTextX, avatarCy + 28);

  // Post body text
  ctx.font = `600 ${bodyFontSize}px ${SYSTEM_FONT}`;
  let lineY = cardY + headerHeight + bodyFontSize + 18;
  for (const line of bodyLines) {
    if (line === "") {
      lineY += Math.round(bodyLineHeight * 0.6);
      continue;
    }
    drawStyledLine(ctx, line, cardX + cardPadX, lineY, isDark ? "#F4F4F5" : "#111827");
    lineY += bodyLineHeight;
  }

  // Footer hairline divider
  const footerTopY = cardY + cardHeight - footerHeight;
  ctx.fillStyle = isDark ? "#27272A" : "#F3F4F6";
  ctx.fillRect(cardX + cardPadX, footerTopY, cardWidth - cardPadX * 2, 2);

  // Attribution left + "jomvera.com" bottom-right (black on light, white on dark)
  const footerCenterY = footerTopY + footerHeight / 2;

  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.font = `700 21px ${SYSTEM_FONT}`;
  ctx.fillStyle = isDark ? "#A1A1AA" : "#6B7280";
  ctx.fillText(
    `@${post.authorHandle} · ${post.timestampLabel}`,
    cardX + cardPadX,
    footerCenterY
  );

  const rightEdge = cardX + cardWidth - cardPadX;

  drawJomveraDomainRight(ctx, rightEdge, footerCenterY, 24, isDark);

  return canvas;
}

/**
 * Downloads a branded Jomvera image for either an image/carousel post
 * or a text-only post, generated 100% client-side.
 */
export async function downloadBrandedPostImage(
  post: SocialPost,
  options?: { imageIndex?: number }
): Promise<void> {
  const hasImageMedia =
    (post.contentType === "image" || post.contentType === "carousel") &&
    post.media.some((item) => item.type === "image" && Boolean(item.url));

  const safeHandle = sanitizeFilenameSegment(post.authorHandle);
  const shortId = sanitizeFilenameSegment(post.id).slice(0, 10);

  if (hasImageMedia) {
    const imageIndex = options?.imageIndex ?? 0;
    const canvas = await generateImagePostCanvas(post, imageIndex);
    const suffix = post.media.length > 1 ? `-slide${imageIndex + 1}` : "";
    await triggerCanvasDownload(
      canvas,
      `jomvera-${safeHandle}-${shortId}${suffix}.png`
    );
    return;
  }

  const canvas = await generateTextPostCanvas(post);
  await triggerCanvasDownload(
    canvas,
    `jomvera-${safeHandle}-${shortId}-card.png`
  );
}
