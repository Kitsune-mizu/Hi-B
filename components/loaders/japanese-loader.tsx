"use client";

export function JapaneseSkeleton() {
  return (
    <div className="space-y-8 p-8 animate-pulse">
      {/* Header Skeleton */}
      <div className="space-y-4">
        <div className="h-10 w-1/3 bg-neutral-100 rounded-lg" />
        <div className="h-4 w-1/2 bg-neutral-100/50 rounded-lg" />
      </div>

      {/* Content Skeleton */}
      <div className="grid gap-6">
        {[1, 2, 3].map((i) => (
          <div key={i} className="space-y-4 p-6 border border-neutral-100/50 rounded-xl">
            <div className="h-6 w-3/4 bg-neutral-100 rounded-lg" />
            <div className="space-y-2">
              <div className="h-4 w-full bg-neutral-100/50 rounded-lg" />
              <div className="h-4 w-5/6 bg-neutral-100/50 rounded-lg" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function JapaneseLoader() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background relative overflow-hidden">
      {/* Decorative Japanese characters */}
      <div className="absolute inset-0 flex items-center justify-center opacity-5 pointer-events-none">
        <div className="relative">
          <span
            className="absolute text-9xl font-heading font-bold text-red-600 animate-pulse"
            style={{ left: "-200px", top: "-100px" }}
          >
            読
          </span>
          <span
            className="absolute text-9xl font-heading font-bold text-red-600 animate-pulse"
            style={{
              right: "-200px",
              bottom: "-100px",
              animationDelay: "0.5s",
            }}
          >
            込
          </span>
        </div>
      </div>

      {/* Loading spinner */}
      <div className="relative w-16 h-16">
        {/* Outer circle */}
        <div className="absolute inset-0 rounded-full border-4 border-neutral-200" />

        {/* Animated border - red accent */}
        <div
          className="absolute inset-0 rounded-full border-4 border-transparent border-t-red-600 border-r-red-600 animate-spin"
          style={{ animationDuration: "1.5s" }}
        />

        {/* Inner circle with Japanese character */}
        <div className="absolute inset-2 rounded-full bg-white flex items-center justify-center border-2 border-neutral-100">
          <span className="text-2xl font-heading font-bold text-red-600 animate-pulse">
            光
          </span>
        </div>
      </div>

      {/* Loading text */}
      <div className="absolute bottom-20 text-center space-y-3">
        <div className="flex items-center justify-center gap-3">
          <div className="h-px w-8 bg-red-600/30" />
          <p className="text-sm font-medium tracking-[0.2em] text-foreground uppercase">
            Loading <span className="text-red-600 mx-1">|</span> 読込中
          </p>
          <div className="h-px w-8 bg-red-600/30" />
        </div>
        <p className="text-xs text-muted-foreground animate-pulse">
          Please wait a moment — お待ちください
        </p>
      </div>
    </div>
  );
}
