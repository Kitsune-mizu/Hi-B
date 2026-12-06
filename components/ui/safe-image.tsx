"use client";

import { useState } from "react";
import Image, { type ImageProps } from "next/image";

const DEFAULT_FALLBACK = "/placeholder.png";

export interface SafeImageProps extends Omit<ImageProps, "src"> {
  src?: string | null;
  fallbackSrc?: string;
}

function extractGoogleDriveFileId(url: URL): string | null {
  if (url.hostname !== "drive.google.com") return null;

  const fileMatch = url.pathname.match(/^\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (fileMatch?.[1]) return fileMatch[1];

  const idParam = url.searchParams.get("id");
  if (idParam && /^[a-zA-Z0-9_-]+$/.test(idParam)) return idParam;

  return null;
}

function normalizeSrc(src: string | null | undefined, fallback: string): string {
  if (typeof src !== "string") return fallback;
  const trimmed = src.trim();
  if (!trimmed || trimmed === "null" || trimmed === "undefined") {
    return fallback;
  }

  // Izinkan path lokal internal (tolak protocol-relative "//domain.com")
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);

    // Wajib HTTPS: tolak http:// (mixed content), javascript:, data:, file:, dll.
    if (parsed.protocol !== "https:") {
      return fallback;
    }

    // Konversi otomatis tautan share Google Drive menjadi tautan gambar langsung
    const driveId = extractGoogleDriveFileId(parsed);
    if (driveId) {
      return `https://lh3.googleusercontent.com/d/${driveId}`;
    }

    return parsed.toString();
  } catch {
    return fallback;
  }
}

export function SafeImage({
  src,
  fallbackSrc = DEFAULT_FALLBACK,
  alt,
  onError,
  unoptimized,
  priority,
  loading,
  ...props
}: SafeImageProps) {
  const normalizedSrc = normalizeSrc(src, fallbackSrc);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  const activeSrc = failedSrc === normalizedSrc ? fallbackSrc : normalizedSrc;
  const isRemote = activeSrc.startsWith("https://");

  const resolvedLoading = priority
    ? undefined
    : loading ?? (activeSrc === fallbackSrc ? "eager" : undefined);

  return (
    <Image
      {...props}
      src={activeSrc}
      alt={alt}
      priority={priority}
      loading={resolvedLoading}
      unoptimized={unoptimized ?? isRemote}
      onError={(event) => {
        if (failedSrc !== normalizedSrc) {
          setFailedSrc(normalizedSrc);
        }
        onError?.(event);
      }}
    />
  );
}