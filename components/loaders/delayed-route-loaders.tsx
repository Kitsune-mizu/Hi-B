"use client";

import { useEffect, useState } from "react";
import { JapaneseLoader } from "@/components/loaders/japanese-loader";
import { KanjiBounceLoader } from "@/components/loaders/kanji-bounce-loader";

function useDelayedVisibility(delayMs = 120) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setVisible(true), delayMs);
    return () => window.clearTimeout(timer);
  }, [delayMs]);

  return visible;
}

export function DelayedJapaneseLoader() {
  const visible = useDelayedVisibility();
  return visible ? <JapaneseLoader /> : null;
}

export function DelayedKanjiBounceLoader() {
  const visible = useDelayedVisibility();
  return visible ? <KanjiBounceLoader /> : null;
}
