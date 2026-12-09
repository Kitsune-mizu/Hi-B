const globalFlag = "__hibiSocketGuardRegistered" as const;
const g = globalThis as Record<string, unknown>;

if (!g[globalFlag] && typeof process !== "undefined" && typeof process.prependListener === "function") {
  g[globalFlag] = true;

  process.prependListener("uncaughtException", (err: NodeJS.ErrnoException) => {
    if (
      (err?.code === "ECONNRESET" || err?.code === "EPIPE") &&
      err?.message === "aborted"
    ) {
      return;
    }
  });
}

export {};