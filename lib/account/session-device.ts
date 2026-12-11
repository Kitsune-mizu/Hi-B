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

function unquoteHint(value: string | null | undefined): string {
  if (!value) return "";
  return value.trim().replace(/^"+|"+$/g, "").trim();
}

function resolveWindowsSeriesFromPlatformVersion(rawVersion: string): string {
  const cleaned = unquoteHint(rawVersion);
  const major = Number.parseInt(cleaned.split(".")[0] || "", 10);

  if (!Number.isFinite(major)) return "Windows 10/11 (NT 10.0)";
  if (major >= 13) return "Windows 11";
  if (major >= 1 && major <= 10) return "Windows 10";
  if (major === 0) return "Windows 7 / 8 / 8.1";

  return "Windows (version unavailable)";
}

export function enrichUserAgentWithClientHints(
  userAgent: string,
  headerStore?: { get(name: string): string | null } | null,
): string {
  const baseUa = userAgent.trim();
  if (!headerStore) return baseUa;

  const platform = unquoteHint(headerStore.get("sec-ch-ua-platform"));
  const platformVersion = unquoteHint(
    headerStore.get("sec-ch-ua-platform-version"),
  );

  const hints: string[] = [];
  if (platform && !baseUa.includes("CH-Platform/")) {
    hints.push(`CH-Platform/${platform}`);
  }
  if (platformVersion && !baseUa.includes("CH-Platform-Version/")) {
    hints.push(`CH-Platform-Version/${platformVersion}`);
  }

  if (hints.length === 0) return baseUa;
  return baseUa ? `${baseUa} ${hints.join(" ")}` : hints.join(" ");
}

export function parseSessionDevice(
  userAgent: string,
  headerStore?: { get(name: string): string | null } | null,
): ParsedDeviceInfo {
  const ua = userAgent.trim();
  const headerPlatform = unquoteHint(headerStore?.get("sec-ch-ua-platform"));
  const headerPlatformVersion = unquoteHint(
    headerStore?.get("sec-ch-ua-platform-version"),
  );

  const embeddedPlatformMatch = ua.match(/\bCH-Platform\/([^\s)]+)/i);
  const embeddedVersionMatch = ua.match(/\bCH-Platform-Version\/([^\s)]+)/i);

  const chPlatform = headerPlatform || embeddedPlatformMatch?.[1] || "";
  const chPlatformVersion =
    headerPlatformVersion || embeddedVersionMatch?.[1] || "";

  if (!ua && !chPlatform) {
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

  let browserName = "";
  let browserVersion = "";

  const edgeMatch = ua.match(/edg(?:e|a|ios)?\/(\d+)/i);
  const operaMatch = ua.match(/(?:opr|opera)\/(\d+)/i);
  const samsungMatch = ua.match(/samsungbrowser\/(\d+)/i);
  const firefoxMatch = ua.match(/(?:firefox|fxios)\/(\d+)/i);
  const chromeMatch = ua.match(/(?:chrome|crios)\/(\d+)/i);
  const safariVersionMatch = ua.match(/version\/(\d+(?:\.\d+)?).*safari/i);

  if (edgeMatch) {
    browserName = "Edge";
    browserVersion = edgeMatch[1] || "";
  } else if (operaMatch) {
    browserName = "Opera";
    browserVersion = operaMatch[1] || "";
  } else if (samsungMatch) {
    browserName = "Samsung Internet";
    browserVersion = samsungMatch[1] || "";
  } else if (firefoxMatch) {
    browserName = "Firefox";
    browserVersion = firefoxMatch[1] || "";
  } else if (chromeMatch) {
    browserName = "Chrome";
    browserVersion = chromeMatch[1] || "";
  } else if (/safari/i.test(ua)) {
    browserName = "Safari";
    browserVersion = safariVersionMatch?.[1] || "";
  }

  const browser = browserName
    ? browserVersion
      ? `${browserName} ${browserVersion}`
      : browserName
    : "Browser";

  let os = "Unknown OS";
  if (/iphone|ipad|ipod/i.test(ua)) {
    const iosVer = ua.match(/os (\d+[._]\d+(?:[._]\d+)?)/i)?.[1]?.replace(/_/g, ".");
    os = iosVer ? `iOS ${iosVer}` : "iOS";
  } else if (/android/i.test(ua) || /^android$/i.test(chPlatform)) {
    const androidVer =
      chPlatformVersion || ua.match(/android\s+(\d+(?:\.\d+)?)/i)?.[1] || "";
    os = androidVer ? `Android ${androidVer}` : "Android";
  } else if (/windows/i.test(ua) || /^windows$/i.test(chPlatform)) {
    if (chPlatformVersion) {
      os = resolveWindowsSeriesFromPlatformVersion(chPlatformVersion);
    } else if (/windows nt 10\.0/i.test(ua)) {
      os = "Windows 10/11 (NT 10.0)";
    } else if (/windows nt 6\.3/i.test(ua)) {
      os = "Windows 8.1";
    } else if (/windows nt 6\.2/i.test(ua)) {
      os = "Windows 8";
    } else if (/windows nt 6\.1/i.test(ua)) {
      os = "Windows 7";
    } else {
      os = "Windows";
    }
  } else if (/mac os x|macintosh/i.test(ua) || /^macos$/i.test(chPlatform)) {
    const macVer =
      chPlatformVersion ||
      ua.match(/mac os x\s+(\d+[._]\d+(?:[._]\d+)?)/i)?.[1]?.replace(/_/g, ".") ||
      "";
    os = macVer ? `macOS ${macVer}` : "macOS";
  } else if (/linux/i.test(ua) || /^linux$/i.test(chPlatform)) {
    os = /ubuntu/i.test(ua)
      ? "Linux (Ubuntu)"
      : /fedora/i.test(ua)
        ? "Linux (Fedora)"
        : "Linux";
  }

  return {
    label: browserName ? `${devicePrefix}, ${browser}` : devicePrefix,
    deviceType,
    browser,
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
  const cfIp = headerStore.get("cf-connecting-ip")?.trim();
  if (cfIp) return cfIp;
  const trueClientIp = headerStore.get("true-client-ip")?.trim();
  if (trueClientIp) return trueClientIp;
  const vercelForwarded = headerStore.get("x-vercel-forwarded-for");
  if (vercelForwarded) {
    const first = vercelForwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const forwarded = headerStore.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = headerStore.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return null;
}
