export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") {
    return;
  }

  const globalFlag = "__hibiSocketGuardRegistered" as const;
  const g = globalThis as Record<string, unknown>;
  if (g[globalFlag]) {
    return;
  }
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