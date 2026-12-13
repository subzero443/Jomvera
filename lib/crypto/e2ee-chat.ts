"use client";

export const E2EE_PREFIX = "enc:v1:";

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64UrlToBytes(input: string): Uint8Array {
  const padded = input.replace(/-/g, "+").replace(/_/g, "/");
  const mod = padded.length % 4;
  const normalized = mod === 0 ? padded : padded + "=".repeat(4 - mod);
  const binary = atob(normalized);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

export function isEncryptedEnvelope(text: string): boolean {
  return typeof text === "string" && text.startsWith(E2EE_PREFIX);
}

export async function importConversationAesKey(
  base64UrlKey: string
): Promise<CryptoKey | null> {
  if (typeof window === "undefined" || !window.crypto?.subtle) return null;
  try {
    const raw = base64UrlToBytes(base64UrlKey);
    const keyBuffer = raw.buffer.slice(
      raw.byteOffset,
      raw.byteOffset + raw.byteLength
    ) as ArrayBuffer;
    return await window.crypto.subtle.importKey(
      "raw",
      keyBuffer,
      { name: "AES-GCM" },
      false,
      ["encrypt", "decrypt"]
    );
  } catch {
    return null;
  }
}

export async function encryptChatMessage(
  plaintext: string,
  key: CryptoKey | null
): Promise<{ content: string; isEncrypted: boolean }> {
  const trimmed = plaintext.trim();
  if (!trimmed || !key || typeof window === "undefined" || !window.crypto?.subtle) {
    return { content: trimmed, isEncrypted: false };
  }
  try {
    const iv = window.crypto.getRandomValues(new Uint8Array(12));
    const encoded = new TextEncoder().encode(trimmed);
    const encryptedBuffer = await window.crypto.subtle.encrypt(
      { name: "AES-GCM", iv },
      key,
      encoded
    );
    const cipherBytes = new Uint8Array(encryptedBuffer);
    return {
      content: `${E2EE_PREFIX}${bytesToBase64Url(iv)}:${bytesToBase64Url(cipherBytes)}`,
      isEncrypted: true,
    };
  } catch {
    return { content: trimmed, isEncrypted: false };
  }
}

export async function decryptChatMessage(
  payload: string,
  key: CryptoKey | null
): Promise<string> {
  if (!payload) return "";
  if (!isEncryptedEnvelope(payload)) {
    return payload;
  }
  if (!key || typeof window === "undefined" || !window.crypto?.subtle) {
    return "🔒 Encrypted message";
  }

  try {
    const body = payload.slice(E2EE_PREFIX.length);
    const parts = body.split(":");
    if (parts.length !== 2) return "🔒 Encrypted message";
    const iv = base64UrlToBytes(parts[0]);
    const ciphertext = base64UrlToBytes(parts[1]);
    const ivBuffer = iv.buffer.slice(
      iv.byteOffset,
      iv.byteOffset + iv.byteLength
    ) as ArrayBuffer;
    const cipherBuffer = ciphertext.buffer.slice(
      ciphertext.byteOffset,
      ciphertext.byteOffset + ciphertext.byteLength
    ) as ArrayBuffer;

    const plainBuffer = await window.crypto.subtle.decrypt(
      { name: "AES-GCM", iv: new Uint8Array(ivBuffer) },
      key,
      cipherBuffer
    );
    return new TextDecoder().decode(plainBuffer);
  } catch {
    return "🔒 Encrypted message";
  }
}
