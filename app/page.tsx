import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { WifiOff } from "lucide-react";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { HeroSection } from "@/components/home/hero-section";
import { BrandShowcase } from "@/components/home/brand-showcase";
import { FeaturedProducts } from "@/components/home/featured-products";
import { CategoryGrid } from "@/components/home/category-grid";
import { ValueProposition } from "@/components/home/value-proposition";
import { AboutDan } from "@/components/home/about-dan";
import {
  classifyError,
  retryIdempotentOperation,
} from "@/lib/errors/error-classifier";
import { logClassifiedError } from "@/lib/errors/error-logger";

export const dynamic = "force-dynamic";

function isNextControlFlowError(error: unknown): boolean {
  if (!error || typeof error !== "object") {
    return false;
  }
  const err = error as { digest?: unknown; name?: unknown };
  if (err.name === "DynamicServerError") {
    return true;
  }
  return (
    typeof err.digest === "string" &&
    (err.digest.startsWith("NEXT_REDIRECT") ||
      err.digest.startsWith("NEXT_NOT_FOUND") ||
      err.digest === "DYNAMIC_SERVER_USAGE")
  );
}

export default async function HomePage() {
  let cartCount = 0;
  let products: any[] = [];
  let catalogNotice: string | null = null;
  let featuredProductsPromise: Promise<
    | { data: any[]; error: null }
    | { data: null; error: unknown }
  > | null = null;

  try {
    const supabase = await createClient();

    // Get current user safely (degrade to guest view if auth service is temporarily unreachable)
    let authUser = null;
    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError) {
        const classified = classifyError(authError);
        if (
          classified.code !== "UNAUTHENTICATED" &&
          classified.code !== "SESSION_EXPIRED"
        ) {
          logClassifiedError(authError, {
            context: "home-page:getUser",
          });
        }
      } else {
        authUser = user;
      }
    } catch (authException) {
      logClassifiedError(authException, {
        context: "home-page:getUser_exception",
      });
    }

    // Route decisions use the database profile as the only role authority.
    if (authUser) {
      let trustedRole: string | null = null;

      try {
        const { data: userProfile, error: profileError } = await supabase
          .from("users")
          .select("role")
          .eq("id", authUser.id)
          .maybeSingle();

        if (profileError) {
          logClassifiedError(profileError, {
            context: "home-page:profile_role",
          });
        } else {
          trustedRole = userProfile?.role ?? null;
        }
      } catch (profileException) {
        logClassifiedError(profileException, {
          context: "home-page:profile_role_exception",
        });
      }

      if (trustedRole === "admin") {
        redirect("/admin/dashboard");
      }


    if (authUser) {
      const metadataRole =
        authUser.app_metadata?.role || authUser.user_metadata?.role;

      if (metadataRole === "admin") {
        redirect("/admin/dashboard");
      }

      if (!metadataRole) {
        try {
          const { data: userProfile, error: profileError } = await supabase
            .from("users")
            .select("role")
            .eq("id", authUser.id)
            .single();

          if (profileError) {
            logClassifiedError(profileError, {
              context: "home-page:profile_role",
            });
          } else if (userProfile?.role === "admin") {
            redirect("/admin/dashboard");
          }
        } catch (profileException) {
          if (isNextControlFlowError(profileException)) {
            throw profileException;
          }
          logClassifiedError(profileException, {
            context: "home-page:profile_role_exception",
          });
        }
      }

      featuredProductsPromise = retryIdempotentOperation(
        async () => {
          const { data, error } = await supabase
            .from("products")
            .select("*")
            .order("created_at", { ascending: false })
            .limit(8);

          if (error) throw error;
          return data || [];
        },
        {
          idempotent: true,
          maxAttempts: 2,
          baseDelayMs: 200,
        },
      ).then(
        (data) => ({ data, error: null as null }),
        (error: unknown) => ({ data: null, error }),
      );

      // Get cart count safely
      try {
        const { count, error: cartError } = await supabase
          .from("cart")
          .select("id", { count: "exact", head: true })
          .eq("user_id", authUser.id);

        if (cartError) {
          logClassifiedError(cartError, {
            context: "home-page:cart_count",
          });
        } else {
          cartCount = count || 0;
        }
      } catch (cartException) {
        logClassifiedError(cartException, {
          context: "home-page:cart_count_exception",
        });
      }
    }

    if (!featuredProductsPromise) {
      featuredProductsPromise = retryIdempotentOperation(
        async () => {
          const { data, error } = await supabase
            .from("products")
            .select("*")
            .order("created_at", { ascending: false })
            .limit(8);

          if (error) throw error;
          return data || [];
        },
        {
          idempotent: true,
          maxAttempts: 2,
          baseDelayMs: 200,
        },
      ).then(
        (data) => ({ data, error: null as null }),
        (error: unknown) => ({ data: null, error }),
      );
    }

    const featuredResult = await featuredProductsPromise;
    if (featuredResult.error) {
      const { classified } = logClassifiedError(featuredResult.error, {
        context: "home-page:featured_products",
      });
      catalogNotice = classified.userMessage;
      products = [];
    } else {
      products = featuredResult.data || [];
    }
  } catch (error) {
    if (isNextControlFlowError(error)) {
      throw error;
    }

    const { classified } = logClassifiedError(error, {
      context: "home-page:main",
    });
    catalogNotice = classified.userMessage;
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Header cartCount={cartCount} />
      <main className="flex-1">
        <HeroSection />
        <BrandShowcase />
        {catalogNotice && (
          <div className="mx-auto mt-8 max-w-7xl px-4 sm:px-6 lg:px-8">
            <div
              role="status"
              className="relative flex w-full flex-col items-center justify-center overflow-hidden rounded-2xl border border-slate-200/80 bg-white px-6 py-5 text-center shadow-sm sm:px-10 sm:py-6"
            >
              {/* Top Neo-Tokyo Accent Bar */}
              <div className="mb-2.5 flex items-center justify-center gap-2.5 font-mono text-[10px] font-bold uppercase tracking-[0.22em] text-slate-400">
                <span className="h-0.5 w-6 rounded-full bg-red-600" aria-hidden="true" />
                <span>{"LINK // \u901a\u4fe1\u65ad\u7d76"}</span>
                <span className="h-0.5 w-6 rounded-full bg-red-600" aria-hidden="true" />
              </div>

              {/* Bilingual Header with Compact Icon */}
              <div className="relative z-10 flex flex-wrap items-center justify-center gap-2.5">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-red-200/80 bg-red-50/70 text-red-600">
                  <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <h3 className="font-heading flex flex-wrap items-center justify-center gap-x-2 text-base font-black tracking-tight text-slate-950 sm:text-lg">
                  <span>Connection Interrupted</span>
                  <span className="font-bold text-red-600" aria-hidden="true">
                    /
                  </span>
                  <span className="text-sm font-bold tracking-widest text-slate-400">
                    {"\u901a\u4fe1\u65ad\u7d76"}
                  </span>
                </h3>
              </div>

              {/* Centered Wide Description */}
              <p className="relative z-10 mt-1.5 max-w-2xl text-xs leading-relaxed text-slate-600 sm:text-sm antialiased">
                {catalogNotice}
              </p>

              {/* Subtle Kanji Watermark */}
              <span
                aria-hidden="true"
                className="pointer-events-none select-none absolute -bottom-4 right-4 text-[84px] font-black leading-none text-slate-100/85 tracking-tighter"
              >
                {"\u7db2"}
              </span>
            </div>
          </div>
        )}
        <FeaturedProducts products={products} />
        <CategoryGrid />
        <ValueProposition />
        <AboutDan />
      </main>
      <Footer />
    </div>
  );
}