/**
 * Lightweight, zero-dependency server-side MP4 (ISO BMFF) inspector.
 * Verifies:
 *  1. Valid MP4 container (`ftyp` box with MP4 brand).
 *  2. Video codec is H.264 (`avc1` / `avc3`) when a sample entry is present,
 *     rejecting unsupported codecs (HEVC/hvc1, VP9/vp09, AV1/av01).
 *  3. Exact container duration parsed from the `mvhd` atom so the 30-second
 *     limit is enforced server-side (not just trusted from the browser).
 */

export interface Mp4InspectionResult {
  isValidMp4: boolean;
  isH264: boolean;
  detectedCodec: string | null;
  durationSeconds: number | null;
  error?: string;
}

const VALID_MP4_BRANDS = new Set([
  "isom",
  "iso2",
  "iso3",
  "iso4",
  "iso5",
  "iso6",
  "mp41",
  "mp42",
  "avc1",
  "M4V ",
  "M4VP",
  "dash",
  "msnv",
  "ndas",
  "ndsc",
  "ndsh",
  "ndsm",
  "ndsp",
  "ndss",
  "ndxc",
  "ndxh",
  "ndxm",
  "ndxp",
  "ndxs",
]);

function readFourCC(buf: Buffer, offset: number): string {
  if (offset < 0 || offset + 4 > buf.length) return "";
  return buf.toString("ascii", offset, offset + 4);
}

function readBoxHeader(
  buf: Buffer,
  offset: number,
  end: number
): { type: string; headerSize: number; boxSize: number } | null {
  if (offset + 8 > end) return null;
  const rawSize = buf.readUInt32BE(offset);
  const type = readFourCC(buf, offset + 4);
  if (rawSize === 0) {
    return { type, headerSize: 8, boxSize: end - offset };
  }
  if (rawSize === 1) {
    if (offset + 16 > end) return null;
    const high = buf.readUInt32BE(offset + 8);
    const low = buf.readUInt32BE(offset + 12);
    const bigSize = high * 4294967296 + low;
    if (bigSize < 16 || offset + bigSize > end) return null;
    return { type, headerSize: 16, boxSize: bigSize };
  }
  if (rawSize < 8 || offset + rawSize > end) return null;
  return { type, headerSize: 8, boxSize: rawSize };
}

function parseMvhdDuration(buf: Buffer, start: number, end: number): number | null {
  if (start + 4 > end) return null;
  const version = buf.readUInt8(start);
  if (version === 0) {
    // version(1) + flags(3) + creation(4) + modification(4) + timescale(4) + duration(4)
    if (start + 20 > end) return null;
    const timescale = buf.readUInt32BE(start + 12);
    const duration = buf.readUInt32BE(start + 16);
    if (!timescale) return null;
    return Number((duration / timescale).toFixed(2));
  }
  if (version === 1) {
    // version(1) + flags(3) + creation(8) + modification(8) + timescale(4) + duration(8)
    if (start + 32 > end) return null;
    const timescale = buf.readUInt32BE(start + 20);
    const durHigh = buf.readUInt32BE(start + 24);
    const durLow = buf.readUInt32BE(start + 28);
    const duration = durHigh * 4294967296 + durLow;
    if (!timescale) return null;
    return Number((duration / timescale).toFixed(2));
  }
  return null;
}

const CONTAINER_BOXES = new Set(["moov", "trak", "mdia", "minf", "stbl"]);
const H264_CODECS = new Set(["avc1", "avc3"]);
const KNOWN_NON_H264_VIDEO_CODECS = new Set([
  "hvc1",
  "hev1",
  "vp09",
  "vp08",
  "av01",
  "mp4v",
]);

function walkMoov(
  buf: Buffer,
  start: number,
  end: number,
  state: {
    durationSeconds: number | null;
    detectedCodec: string | null;
    isH264: boolean;
  }
) {
  let offset = start;
  while (offset + 8 <= end) {
    const header = readBoxHeader(buf, offset, end);
    if (!header) break;
    const payloadStart = offset + header.headerSize;
    const boxEnd = offset + header.boxSize;

    if (header.type === "mvhd" && state.durationSeconds === null) {
      state.durationSeconds = parseMvhdDuration(buf, payloadStart, boxEnd);
    } else if (header.type === "stsd") {
      // FullBox: version(1)+flags(3)+entry_count(4), then sample entries
      if (payloadStart + 16 <= boxEnd) {
        const entryCount = Math.min(8, buf.readUInt32BE(payloadStart + 4));
        let entryOffset = payloadStart + 8;
        for (let i = 0; i < entryCount && entryOffset + 8 <= boxEnd; i += 1) {
          const entryHeader = readBoxHeader(buf, entryOffset, boxEnd);
          if (!entryHeader) break;
          if (H264_CODECS.has(entryHeader.type)) {
            state.isH264 = true;
            state.detectedCodec = entryHeader.type;
          } else if (
            KNOWN_NON_H264_VIDEO_CODECS.has(entryHeader.type) &&
            !state.isH264
          ) {
            state.detectedCodec = entryHeader.type;
          }
          entryOffset += entryHeader.boxSize;
        }
      }
    } else if (CONTAINER_BOXES.has(header.type)) {
      walkMoov(buf, payloadStart, boxEnd, state);
    }

    offset = boxEnd;
  }
}

export function inspectMp4Buffer(buffer: Buffer): Mp4InspectionResult {
  if (!buffer || buffer.length < 16) {
    return {
      isValidMp4: false,
      isH264: false,
      detectedCodec: null,
      durationSeconds: null,
      error: "Uploaded file is too small to be a valid MP4 video.",
    };
  }

  let hasValidFtyp = false;
  let offset = 0;
  const end = buffer.length;
  const state = {
    durationSeconds: null as number | null,
    detectedCodec: null as string | null,
    isH264: false,
  };

  while (offset + 8 <= end) {
    const header = readBoxHeader(buffer, offset, end);
    if (!header) break;
    const payloadStart = offset + header.headerSize;
    const boxEnd = offset + header.boxSize;

    if (header.type === "ftyp") {
      const majorBrand = readFourCC(buffer, payloadStart);
      if (VALID_MP4_BRANDS.has(majorBrand)) {
        hasValidFtyp = true;
      } else {
        // Check compatible brands after major_brand(4) + minor_version(4)
        for (let b = payloadStart + 8; b + 4 <= boxEnd; b += 4) {
          const compat = readFourCC(buffer, b);
          if (VALID_MP4_BRANDS.has(compat)) {
            hasValidFtyp = true;
            break;
          }
        }
      }
    } else if (header.type === "moov") {
      walkMoov(buffer, payloadStart, boxEnd, state);
    }

    offset = boxEnd;
  }

  if (!hasValidFtyp) {
    return {
      isValidMp4: false,
      isH264: false,
      detectedCodec: state.detectedCodec,
      durationSeconds: state.durationSeconds,
      error: "Only valid MP4 (H.264) videos are supported initially.",
    };
  }

  if (
    state.detectedCodec &&
    !state.isH264 &&
    KNOWN_NON_H264_VIDEO_CODECS.has(state.detectedCodec)
  ) {
    return {
      isValidMp4: true,
      isH264: false,
      detectedCodec: state.detectedCodec,
      durationSeconds: state.durationSeconds,
      error: `Unsupported video codec (${state.detectedCodec}). Please upload an MP4 encoded with H.264 (AVC).`,
    };
  }

  return {
    isValidMp4: true,
    isH264: state.isH264 || state.detectedCodec === null,
    detectedCodec: state.detectedCodec,
    durationSeconds: state.durationSeconds,
  };
}
