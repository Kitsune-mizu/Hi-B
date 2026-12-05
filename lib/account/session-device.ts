export type SessionDeviceType = "desktop" | "mobile" | "tablet";

export interface ParsedDeviceInfo {
  label: string;
  deviceType: SessionDeviceType;
  browser: string;
  os: string;
}

export interface CustomerActiveSession {
  id: string;
  deviceLabel: string;
  deviceType: SessionDeviceType;
  os: string;
  ipAddress: string | null;
  lastActiveAt: string;
  isCurrent: boolean;
}

export function parseSessionDevice(userAgent: string): ParsedDeviceInfo {
  const ua = userAgent.trim();
  if (!ua) {
    return {
      label: "Desktop Browser",
      deviceType: "desktop",
      browser: "Browser",
      os: "Unknown OS",
    };
  }

  const isTablet = /ipad|tablet|playbook|silk|(android(?!.*mobile))/i.test(ua);
  const isMobile =
    !isTablet &&
    /mobile|iphone|ipod|android.*mobile|blackberry|iemobile|opera mini/i.test(ua);

  const deviceType: SessionDeviceType = isTablet
    ? "tablet"
    : isMobile
      ? "mobile"
      : "desktop";

  const devicePrefix = isTablet
    ? "Tablet Browser"
    : isMobile
      ? "Mobile Browser"
      : "Desktop Browser";

  let browser = "";
  if (/edg(?:e|a|ios)?\//i.test(ua)) {
    browser = "Edge";
  } else if (/opr\/|opera/i.test(ua)) {
    browser = "Opera";
  } else if (/samsungbrowser\//i.test(ua)) {
    browser = "Samsung Internet";
  } else if (/firefox|fxios/i.test(ua)) {
    browser = "Firefox";
  } else if (/chrome|crios/i.test(ua)) {
    browser = "Chrome";
  } else if (/safari/i.test(ua)) {
    browser = "Safari";
  }

  let os = "Unknown OS";
  if (/iphone|ipad|ipod/i.test(ua)) {
    os = "iOS";
  } else if (/android/i.test(ua)) {
    os = "Android";
  } else if (/windows/i.test(ua)) {
    os = "Windows";
  } else if (/mac os x|macintosh/i.test(ua)) {
    os = "macOS";
  } else if (/linux/i.test(ua)) {
    os = "Linux";
  }

  return {
    label: browser ? `${devicePrefix}, ${browser}` : devicePrefix,
    deviceType,
    browser: browser || "Browser",
    os,
  };
}

export function extractSessionIdFromAccessToken(
  accessToken?: string | null,
): string | null {
  if (!accessToken || typeof accessToken !== "string") return null;
  const parts = accessToken.split(".");
  if (parts.length < 2) return null;

  try {
    const payloadJson = Buffer.from(parts[1], "base64url").toString("utf8");
    const payload = JSON.parse(payloadJson) as Record<string, unknown>;
    return typeof payload.session_id === "string" && payload.session_id.trim()
      ? payload.session_id.trim()
      : null;
  } catch {
    return null;
  }
}

export function extractClientIpFromHeaders(headerStore: {
  get(name: string): string | null;
}): string | null {
  const forwarded = headerStore.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = headerStore.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  const cfIp = headerStore.get("cf-connecting-ip")?.trim();
  if (cfIp) return cfIp;
  return null;
}