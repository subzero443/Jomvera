/**
 * Network-quality helpers for adaptive media loading on 2G, 3G, 4G, and 5G connections.
 * Uses the Network Information API where available with safe SSR and fallback defaults.
 */

export type NetworkTier = "slow" | "medium" | "fast";

interface NetworkInformationLike {
  effectiveType?: "slow-2g" | "2g" | "3g" | "4g";
  saveData?: boolean;
  addEventListener?: (type: "change", listener: () => void) => void;
  removeEventListener?: (type: "change", listener: () => void) => void;
}

interface NavigatorWithConnection extends Navigator {
  connection?: NetworkInformationLike;
  mozConnection?: NetworkInformationLike;
  webkitConnection?: NetworkInformationLike;
}

function getConnection(): NetworkInformationLike | null {
  if (typeof navigator === "undefined") return null;
  const nav = navigator as NavigatorWithConnection;
  return nav.connection ?? nav.mozConnection ?? nav.webkitConnection ?? null;
}

export function getNetworkTier(): NetworkTier {
  const conn = getConnection();
  if (!conn) return "fast";
  if (
    conn.saveData === true ||
    conn.effectiveType === "slow-2g" ||
    conn.effectiveType === "2g"
  ) {
    return "slow";
  }
  if (conn.effectiveType === "3g") {
    return "medium";
  }
  return "fast";
}

export const getServerNetworkTier = (): NetworkTier => "medium";

export function subscribeNetworkTier(onStoreChange: () => void): () => void {
  const conn = getConnection();
  if (!conn?.addEventListener || !conn?.removeEventListener) {
    return () => {};
  }
  conn.addEventListener("change", onStoreChange);
  return () => {
    conn.removeEventListener?.("change", onStoreChange);
  };
}

export function getOptimalFeedVideoPreload(tier?: NetworkTier): "none" | "metadata" {
  const resolved = tier ?? getNetworkTier();
  return resolved === "slow" ? "none" : "metadata";
}

export function getOptimalPlayerVideoPreload(
  isActive: boolean,
  tier?: NetworkTier
): "none" | "metadata" | "auto" {
  const resolved = tier ?? getNetworkTier();
  if (!isActive) {
    return resolved === "fast" ? "metadata" : "none";
  }
  return resolved === "slow" ? "metadata" : "auto";
}

export function shouldAutoPlayFeedVideo(tier?: NetworkTier): boolean {
  const resolved = tier ?? getNetworkTier();
  return resolved !== "slow";
}

export function getOptimalImageQuality(tier?: NetworkTier): 50 | 65 | 75 {
  const resolved = tier ?? getNetworkTier();
  if (resolved === "slow") return 50;
  if (resolved === "medium") return 65;
  return 75;
}
