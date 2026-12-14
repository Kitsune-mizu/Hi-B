"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { m, useScroll, useSpring } from "motion/react";
import {
  Menu,
  ShoppingCart,
  User,
  Heart,
  ChevronDown,
  ChevronRight,
  Package,
  Home,
  Grid,
  Bell,
  Settings,
} from "lucide-react";

import {
  LogoutDropdownItem,
  LogoutLink,
} from "@/components/auth/logout-button";

import { Button } from "@/components/ui/button";
import { HikaruLogoMinimal } from "@/components/ui/hikaru-logo";
import { createClient } from "@/lib/supabase/client";
import { useAuth } from "@/contexts/auth-context";
import { useSessionSync } from "@/hooks/use-session-sync";
import { useWishlistActions } from "@/hooks/use-wishlist-actions";
import { NotificationCenter } from "@/components/notifications/notification-center";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import {
  Sheet,
  SheetContent,
  SheetTrigger,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

interface HeaderProps {
  cartCount?: number;
}

const EASE_OUT_EXPO: [number, number, number, number] = [0.22, 1, 0.36, 1];
const SPRING_TACTILE = { type: "spring" as const, stiffness: 420, damping: 28 };
const ACTIVE_ORDERS_REFRESH_COOLDOWN_MS = 30_000;

export function registerForcedRefresh(
  inFlightUserIds: Set<string>,
  pendingForcedUserIds: Set<string>,
  userId: string,
  force: boolean,
): boolean {
  if (!inFlightUserIds.has(userId)) return false;
  if (force) pendingForcedUserIds.add(userId);
  return true;
}

const categories = [
  { name: "Sandals", href: "/products?category=Sandals", japanese: "サンダル" },
  { name: "Hiking Shoes", href: "/products?category=Hiking+Shoes", japanese: "登山靴" },
  { name: "Backpacks", href: "/products?category=Backpacks", japanese: "バックパック" },
  { name: "Jackets", href: "/products?category=Jackets", japanese: "ジャケット" },
  { name: "Outdoor Equipment", href: "/products?category=Equipment", japanese: "装備" },
];

export function Header({ cartCount = 0 }: HeaderProps) {
  const pathname = usePathname();
  const { user: currentUser, loading } = useAuth();
  useSessionSync();
  const { wishlistIds } = useWishlistActions();

  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 280,
    damping: 32,
    restDelta: 0.001,
  });

  const [mobileOpen, setMobileOpen] = useState(false);
  const [categoriesExpanded, setCategoriesExpanded] = useState(false);
  const [categoriesMenuOpen, setCategoriesMenuOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);

  const userId = !loading && currentUser?.id ? currentUser.id : null;
  const [unreadNotificationsState, setUnreadNotificationsState] = useState<{
    userId: string;
    count: number;
  } | null>(null);
  const unreadNotificationsCount =
    userId && unreadNotificationsState?.userId === userId
      ? unreadNotificationsState.count
      : 0;
  const handleUnreadNotificationsCountChange = useCallback(
    (count: number) => {
      if (!userId) return;
      setUnreadNotificationsState({ userId, count });
    },
    [userId]
  );
  const [activeOrdersState, setActiveOrdersState] = useState<{
    userId: string;
    count: number;
  } | null>(null);
  const activeOrdersCount =
    userId && activeOrdersState?.userId === userId
      ? activeOrdersState.count
      : 0;
  const mountedRef = useRef(false);
  const latestUserIdRef = useRef<string | null>(null);
  const inFlightUserIdsRef = useRef(new Set<string>());
  const pendingForcedUserIdsRef = useRef(new Set<string>());
  const lastFetchByUserRef = useRef(new Map<string, number>());
  const fetchActiveOrdersCountRef = useRef<
    ((force?: boolean) => Promise<void>) | null
  >(null);

  useEffect(() => {
    mountedRef.current = true;
    const pendingForcedUserIds = pendingForcedUserIdsRef.current;
    return () => {
      mountedRef.current = false;
      pendingForcedUserIds.clear();
    };
  }, []);

  useEffect(() => {
    const handleResize = () => {
      setCategoriesMenuOpen(false);
      setAccountMenuOpen(false);
      if (window.innerWidth >= 1024) {
        setMobileOpen(false);
      }
    };

    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const fetchActiveOrdersCount = useCallback(
    async (force = false) => {
      if (
        !mountedRef.current ||
        !userId ||
        latestUserIdRef.current !== userId
      ) {
        return;
      }

      const now = Date.now();
      const lastFetchAt = lastFetchByUserRef.current.get(userId) ?? 0;
      if (
        registerForcedRefresh(
          inFlightUserIdsRef.current,
          pendingForcedUserIdsRef.current,
          userId,
          force,
        )
      ) {
        return;
      }

      if (
        !force &&
        now - lastFetchAt < ACTIVE_ORDERS_REFRESH_COOLDOWN_MS
      ) {
        return;
      }

      inFlightUserIdsRef.current.add(userId);
      lastFetchByUserRef.current.set(userId, now);
      const requestUserId = userId;

      try {
        const supabase = createClient();
        if (!supabase) return;

        const { count, error } = await supabase
          .from("orders")
          .select("id", { count: "exact", head: true })
          .eq("user_id", requestUserId)
          .in("status", [
            "pending",
            "processing",
            "confirmed",
            "preparing",
            "shipped",
            "canceled_request",
          ]);

        if (
          !error &&
          mountedRef.current &&
          latestUserIdRef.current === requestUserId
        ) {
          setActiveOrdersState({
            userId: requestUserId,
            count: count ?? 0,
          });
        }
      } catch (error) {
        console.error("Failed to fetch active orders count:", error);
      } finally {
        inFlightUserIdsRef.current.delete(requestUserId);
        const shouldRunPendingForcedRefresh =
          pendingForcedUserIdsRef.current.delete(requestUserId);

        if (
          shouldRunPendingForcedRefresh &&
          mountedRef.current &&
          latestUserIdRef.current === requestUserId
        ) {
          void fetchActiveOrdersCountRef.current?.(true);
        }
      }
    },
    [userId],
  );

  useEffect(() => {
    fetchActiveOrdersCountRef.current = fetchActiveOrdersCount;
    return () => {
      fetchActiveOrdersCountRef.current = null;
    };
  }, [fetchActiveOrdersCount]);

  useEffect(() => {
    latestUserIdRef.current = userId;
    if (!userId) return;
    let cancelled = false;

    const handleOrdersChanged = () => {
      void fetchActiveOrdersCount(true);
    };
    const handleFocus = () => {
      void fetchActiveOrdersCount(false);
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        void fetchActiveOrdersCount(false);
      }
    };

    queueMicrotask(() => {
      if (cancelled) return;
      void fetchActiveOrdersCount(true);
    });
    window.addEventListener("orders:changed", handleOrdersChanged);
    window.addEventListener("focus", handleFocus);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      cancelled = true;
      window.removeEventListener("orders:changed", handleOrdersChanged);
      window.removeEventListener("focus", handleFocus);
      document.removeEventListener(
        "visibilitychange",
        handleVisibilityChange,
      );
    };
  }, [fetchActiveOrdersCount, userId]);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;

    queueMicrotask(() => {
      if (cancelled) return;
      void fetchActiveOrdersCount(false);
    });

    return () => {
      cancelled = true;
    };
  }, [fetchActiveOrdersCount, pathname, userId]);

  const userInitial = (currentUser?.name ?? "U").charAt(0).toUpperCase();
  const displayName = currentUser?.name ?? "User";
  const displayRole = "Customer";
  const wishlistCount = !loading && currentUser ? wishlistIds.length : 0;
  const isProfileActive =
    pathname === "/account" ||
    pathname.startsWith("/account/profile") ||
    pathname.startsWith("/account/addresses") || pathname.startsWith("/account/payment-methods");
  const isOrdersActive = pathname === "/account/orders" || pathname.startsWith("/account/orders/");
  const isWishlistActive = pathname === "/account/wishlist" || pathname.startsWith("/account/wishlist/");
  const isNotificationsActive = pathname === "/account/notifications" || pathname.startsWith("/account/notifications/");
  const isSettingsActive = pathname === "/account/settings" || pathname.startsWith("/account/settings/");
  const isCartActive = pathname === "/cart" || pathname.startsWith("/cart/");
  const isAccountActive = pathname === "/account" || pathname.startsWith("/account/");

  return (
    <header className="sticky top-0 z-50 w-full border-b border-slate-200/80 bg-white/95 backdrop-blur-md shadow-sm transition-all">
      {/* Announcement Bar Premium */}
      <div className="bg-slate-900 py-2 text-center text-[11px] font-medium tracking-[0.15em] text-white flex items-center justify-center gap-1 sm:gap-2 px-4">
        <span className="text-slate-300">FREE SHIPPING ON ORDERS OVER $100</span>
        <span className="opacity-30">|</span>
        <span className="text-slate-300 font-medium tracking-normal">冒険を始めよう</span>
      </div>

      <div className="max-w-[1600px] mx-auto px-6 lg:px-10">
        <div className="flex h-16 items-center justify-between gap-4">
          {/* LEFT SIDE: Mobile Menu + Logo */}
          <div className="flex items-center gap-3">
            {/* Mobile Navigation Trigger */}
            <div className="lg:hidden">
              <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
                <SheetTrigger asChild>
                  <Button variant="ghost" size="icon" className="h-10 w-10 rounded-full text-slate-700 hover:bg-slate-200/75 active:bg-slate-200 transition-colors">
                    <m.span
                      whileTap={{ scale: 0.9 }}
                      transition={SPRING_TACTILE}
                      className="inline-flex items-center justify-center"
                    >
                      <Menu className="h-5 w-5 text-slate-700" />
                    </m.span>
                  </Button>
                </SheetTrigger>

                <SheetContent side="left" className="overflow-hidden flex w-[310px] flex-col p-0 rounded-r-2xl border-r border-slate-200 bg-white/95 [&>button]:z-30">
                  <div className="relative flex flex-1 flex-col overflow-hidden">
                    <SheetTitle className="sr-only">Navigation Menu</SheetTitle>
                    <SheetDescription className="sr-only">Main navigation links</SheetDescription>

                    {/* Subtle Neo-Tokyo Accents: Garis Turun & Garis Siku */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none select-none absolute inset-0 overflow-hidden z-0"
                    >
                      {/* Garis Turun (Vertical Descending Line) */}
                      <span className="absolute right-3.5 top-20 bottom-24 w-[1px] bg-gradient-to-b from-slate-200/90 via-slate-300/60 to-transparent" />
                      <span className="absolute right-3.5 top-28 h-7 w-[1.5px] bg-red-600/75 rounded-full" />

                      {/* Garis Siku (Corner Brackets) */}
                      <span className="absolute top-3 left-3 h-3 w-3 border-t-[1.5px] border-l-[1.5px] border-red-600/65" />
                      <span className="absolute bottom-2.5 left-2.5 h-2.5 w-2.5 border-b-[1.5px] border-l-[1.5px] border-slate-300/85" />
                      <span className="absolute bottom-2.5 right-2.5 h-2.5 w-2.5 border-b-[1.5px] border-r-[1.5px] border-red-600/65" />

                      {/* Kanji Watermark */}
                      <span className="absolute -right-3 bottom-16 text-[88px] font-black text-slate-100/85 leading-none">
                        光
                      </span>
                    </div>

                    {/* Mobile Drawer Header Accent */}
                    <div className="relative z-10 border-b border-slate-100 px-5 py-4 bg-slate-50/60">
                      <div className="flex items-center gap-1.5 mb-2.5">
                        <span className="h-0.5 w-3.5 bg-red-600 rounded-full" />
                        <span className="font-mono text-[9px] font-bold tracking-[0.22em] text-slate-400 uppercase">
                          NAV // MENU
                        </span>
                        <span className="inline-flex items-center rounded bg-[#FFE600] px-1.5 py-0.2 font-mono text-[8px] font-black tracking-wider text-slate-950 uppercase">
                          HUD
                        </span>
                      </div>
                      <div className="flex items-center gap-3">
                        <HikaruLogoMinimal />
                        <div className="flex flex-col leading-none">
                          <span className="text-xs font-black tracking-[0.15em] text-slate-900">HIKARU</span>
                          <span className="text-[9px] font-bold tracking-widest text-slate-600 mt-1">冒険 BOUKEN</span>
                        </div>
                      </div>
                    </div>

                  {/* Mobile Drawer User Info */}
                  {!loading && currentUser && (
                    <div className="relative z-10 flex items-center gap-3 border-b border-slate-100 bg-slate-50/80 px-5 py-4">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-950 text-sm font-bold text-white shadow-sm">
                        {userInitial}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-slate-900">{displayName}</p>
                        <p className="flex items-center gap-1.5 text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider mt-0.5">
                          <span className="h-1.5 w-1.5 rounded-full bg-red-600 shrink-0" />
                          <span>{displayRole}</span>
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Mobile Drawer Navigation List */}
                  <nav className="relative z-10 flex-1 overflow-y-auto px-3 py-4 space-y-1">
                    <Link
                      href="/"
                      onClick={() => setMobileOpen(false)}
                      className={cn(
                        "flex items-center justify-between gap-3 px-4 py-3 text-sm font-semibold rounded-2xl transition-all duration-200 active:bg-slate-200",
                        pathname === "/"
                          ? "bg-slate-200/80 text-slate-950 [&_svg]:text-red-600"
                          : "text-slate-600 hover:bg-slate-200/75 hover:text-slate-950 [&_svg]:text-slate-400 hover:[&_svg]:text-slate-700"
                      )}
                    >
                      <span className="flex items-center gap-3">
                        <Home className="h-4 w-4 transition-colors" />
                        <span>Home</span>
                        <span className="text-[10px] font-medium text-slate-400">ホーム</span>
                      </span>
                      {pathname === "/" && (
                        <span className="h-1.5 w-1.5 rounded-full bg-[#FFE600] ring-1 ring-slate-900/25 shrink-0" />
                      )}
                    </Link>

                    <Link
                      href="/products"
                      onClick={() => setMobileOpen(false)}
                      className={cn(
                        "flex items-center justify-between gap-3 px-4 py-3 text-sm font-semibold rounded-2xl transition-all duration-200 active:bg-slate-200",
                        pathname === "/products"
                          ? "bg-slate-200/80 text-slate-950 [&_svg]:text-red-600"
                          : "text-slate-600 hover:bg-slate-200/75 hover:text-slate-950 [&_svg]:text-slate-400 hover:[&_svg]:text-slate-700"
                      )}
                    >
                      <span className="flex items-center gap-3">
                        <Grid className="h-4 w-4 transition-colors" />
                        <span>Shop All</span>
                        <span className="text-[10px] font-medium text-slate-400">全商品</span>
                      </span>
                      {pathname === "/products" && (
                        <span className="h-1.5 w-1.5 rounded-full bg-[#FFE600] ring-1 ring-slate-900/25 shrink-0" />
                      )}
                    </Link>

                    {/* Mobile Drawer Categories Sublist */}
                    <div className="space-y-0.5">
                      <button
                        type="button"
                        onClick={() => setCategoriesExpanded((v) => !v)}
                        className={cn(
                          "cursor-pointer flex w-full items-center justify-between gap-3 px-4 py-3 text-sm font-semibold rounded-2xl transition-all duration-200 active:bg-slate-200",
                          categoriesExpanded
                            ? "bg-slate-100/90 text-slate-950 [&_svg]:text-slate-700"
                            : "text-slate-600 hover:bg-slate-200/75 hover:text-slate-950 [&_svg]:text-slate-400 hover:[&_svg]:text-slate-700"
                        )}
                      >
                        <div className="flex items-center gap-3">
                          <Package className="h-4 w-4 transition-colors" />
                          <span>Categories</span>
                          <span className="text-[10px] font-medium text-slate-400">分類</span>
                        </div>
                        <ChevronRight className={cn("h-4 w-4 transition-transform duration-200", categoriesExpanded && "rotate-90")} />
                      </button>

                      {categoriesExpanded && (
                        <m.div
                          initial={{ opacity: 0, y: -4 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
                          className="mt-1.5 mx-2 bg-slate-50/90 rounded-2xl border border-slate-200/70 p-1.5 space-y-0.5"
                        >
                          {categories.map((cat) => (
                            <Link
                              key={cat.name}
                              href={cat.href}
                              onClick={() => setMobileOpen(false)}
                              className="flex items-center justify-between px-4 py-2 text-xs font-semibold text-slate-700 rounded-xl hover:bg-slate-200/60 active:bg-slate-200/80 hover:text-slate-950 transition-colors"
                            >
                              <span>{cat.name}</span>
                              <span className="text-[10px] text-slate-400 font-medium">{cat.japanese}</span>
                            </Link>
                          ))}
                        </m.div>
                      )}
                    </div>

                    {/* Logged In Drawer Quick Links */}
                    {!loading && currentUser && (
                      <div className="pt-2 mt-2 border-t border-slate-100 space-y-1">
                        <Link
                          href="/account"
                          onClick={() => setMobileOpen(false)}
                          className={cn(
                            "flex items-center justify-between gap-3 px-4 py-3 text-sm font-semibold rounded-2xl transition-all duration-200 active:bg-slate-200",
                            isProfileActive
                              ? "bg-slate-200/80 text-slate-950 [&_svg]:text-red-600"
                              : "text-slate-600 hover:bg-slate-200/75 hover:text-slate-950 [&_svg]:text-slate-400 hover:[&_svg]:text-slate-700"
                          )}
                        >
                          <span className="flex items-center gap-3">
                            <User className="h-4 w-4 transition-colors" />
                            <span>Profile</span>
                            <span className="text-[10px] font-medium text-slate-400">会員</span>
                          </span>
                          {isProfileActive && (
                            <span className="h-1.5 w-1.5 rounded-full bg-[#FFE600] ring-1 ring-slate-900/25 shrink-0" />
                          )}
                        </Link>

                        <Link
                          href="/account/orders"
                          onClick={() => setMobileOpen(false)}
                          className={cn(
                            "flex items-center justify-between gap-3 px-4 py-3 text-sm font-semibold rounded-2xl transition-all duration-200 active:bg-slate-200",
                            isOrdersActive
                              ? "bg-slate-200/80 text-slate-950 [&_svg]:text-red-600"
                              : "text-slate-600 hover:bg-slate-200/75 hover:text-slate-950 [&_svg]:text-slate-400 hover:[&_svg]:text-slate-700"
                          )}
                        >
                          <span className="flex items-center gap-3">
                            <Package className="h-4 w-4 transition-colors" />
                            <span>My Orders</span>
                            <span className="text-[10px] font-medium text-slate-400">注文</span>
                          </span>
                          {activeOrdersCount > 0 ? (
                            <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1.5 text-[10px] font-bold text-white">
                              {activeOrdersCount > 99 ? "99+" : activeOrdersCount}
                            </span>
                          ) : (
                            isOrdersActive && (
                              <span className="h-1.5 w-1.5 rounded-full bg-[#FFE600] ring-1 ring-slate-900/25 shrink-0" />
                            )
                          )}
                        </Link>

                        <Link
                          href="/account/wishlist"
                          onClick={() => setMobileOpen(false)}
                          className={cn(
                            "flex items-center justify-between gap-3 px-4 py-3 text-sm font-semibold rounded-2xl transition-all duration-200 active:bg-slate-200",
                            isWishlistActive
                              ? "bg-slate-200/80 text-slate-950 [&_svg]:text-red-600"
                              : "text-slate-600 hover:bg-slate-200/75 hover:text-slate-950 [&_svg]:text-slate-400 hover:[&_svg]:text-slate-700"
                          )}
                        >
                          <span className="flex items-center gap-3">
                            <Heart className="h-4 w-4 transition-colors" />
                            <span>Wishlist</span>
                            <span className="text-[10px] font-medium text-slate-400">保存</span>
                          </span>
                          {wishlistCount > 0 ? (
                            <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1.5 text-[10px] font-bold text-white">
                              {wishlistCount > 99 ? "99+" : wishlistCount}
                            </span>
                          ) : (
                            isWishlistActive && (
                              <span className="h-1.5 w-1.5 rounded-full bg-[#FFE600] ring-1 ring-slate-900/25 shrink-0" />
                            )
                          )}
                        </Link>

                        <Link
                          href="/account/notifications"
                          onClick={() => setMobileOpen(false)}
                          className={cn(
                            "flex items-center justify-between gap-3 px-4 py-3 text-sm font-semibold rounded-2xl transition-all duration-200 active:bg-slate-200",
                            isNotificationsActive
                              ? "bg-slate-200/80 text-slate-950 [&_svg]:text-red-600"
                              : "text-slate-600 hover:bg-slate-200/75 hover:text-slate-950 [&_svg]:text-slate-400 hover:[&_svg]:text-slate-700"
                          )}
                        >
                          <span className="flex items-center gap-3">
                            <Bell className="h-4 w-4 transition-colors" />
                            <span>Notifications</span>
                            <span className="text-[10px] font-medium text-slate-400">通知</span>
                          </span>
                          {unreadNotificationsCount > 0 ? (
                            <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1.5 text-[10px] font-bold text-white">
                              {unreadNotificationsCount > 99 ? "99+" : unreadNotificationsCount}
                            </span>
                          ) : (
                            isNotificationsActive && (
                              <span className="h-1.5 w-1.5 rounded-full bg-[#FFE600] ring-1 ring-slate-900/25 shrink-0" />
                            )
                          )}
                        </Link>

                        <Link
                          href="/account/settings"
                          onClick={() => setMobileOpen(false)}
                          className={cn(
                            "flex items-center justify-between gap-3 px-4 py-3 text-sm font-semibold rounded-2xl transition-all duration-200 active:bg-slate-200",
                            isSettingsActive
                              ? "bg-slate-200/80 text-slate-950 [&_svg]:text-red-600"
                              : "text-slate-600 hover:bg-slate-200/75 hover:text-slate-950 [&_svg]:text-slate-400 hover:[&_svg]:text-slate-700"
                          )}
                        >
                          <span className="flex items-center gap-3">
                            <Settings className="h-4 w-4 transition-colors" />
                            <span>Settings</span>
                            <span className="text-[10px] font-medium text-slate-400">設定</span>
                          </span>
                          {isSettingsActive && (
                            <span className="h-1.5 w-1.5 rounded-full bg-[#FFE600] ring-1 ring-slate-900/25 shrink-0" />
                          )}
                        </Link>
                      </div>
                    )}
                  </nav>

                  {/* Mobile Drawer Logout/Sign In Area */}
                  <div className="relative z-10 border-t border-slate-100 p-4 bg-slate-50/70">
                    {!loading ? (
                      currentUser ? (
                        <div onClick={() => setMobileOpen(false)} className="rounded-lg overflow-hidden">
                          <LogoutLink />
                        </div>
                      ) : (
                        <Link href="/auth/login" onClick={() => setMobileOpen(false)}>
                          <Button className="w-full bg-slate-900 hover:bg-slate-800 text-white rounded-full h-10 font-semibold text-sm">
                            Sign In
                          </Button>
                        </Link>
                      )
                    ) : null}
                  </div>
                  </div>
                </SheetContent>
              </Sheet>
            </div>

            {/* Main Brand Logo Link */}
            <Link href="/" className="flex-shrink-0 transition-opacity hover:opacity-90">
              <HikaruLogoMinimal />
            </Link>
          </div>

          {/* DESKTOP CENTER NAVIGATION */}
          <nav className="hidden items-center gap-6 lg:flex">
            <Link
              href="/"
              className={cn(
                "px-4 py-1.5 rounded-full text-sm font-semibold transition-colors",
                pathname === "/"
                  ? "bg-slate-200/80 text-slate-950"
                  : "text-slate-600 hover:text-slate-950 hover:bg-slate-200/75"
              )}
            >
              Home
            </Link>

            <Link
              href="/products"
              className={cn(
                "px-4 py-1.5 rounded-full text-sm font-semibold transition-colors",
                pathname === "/products" || pathname.startsWith("/products/")
                  ? "bg-slate-200/80 text-slate-950"
                  : "text-slate-600 hover:text-slate-950 hover:bg-slate-200/75"
              )}
            >
              Shop All
            </Link>

            {/* Categories Dropdown Menu */}
            <DropdownMenu open={categoriesMenuOpen} onOpenChange={setCategoriesMenuOpen}>
              <DropdownMenuTrigger
                className={cn(
                  "group flex items-center gap-1.5 px-4 py-1.5 rounded-full text-sm font-semibold transition-colors outline-none",
                  categoriesMenuOpen
                    ? "bg-slate-200/90 text-slate-950"
                    : "text-slate-600 hover:text-slate-950 hover:bg-slate-200/75"
                )}
              >
                Categories
                <ChevronDown className="h-3.5 w-3.5 text-slate-400 transition-transform duration-200 group-data-[state=open]:rotate-180 group-data-[state=open]:text-slate-700" />
              </DropdownMenuTrigger>

              <DropdownMenuContent
                align="start"
                sideOffset={8}
                className="w-72 p-2 rounded-2xl bg-white/95 backdrop-blur-md border border-slate-200/80 shadow-xl shadow-slate-900/5"
              >
                <div className="px-3 py-2 mb-1.5 border-b border-slate-100 flex items-center justify-between">
                  <span className="text-[10px] font-black tracking-[0.18em] text-slate-900 uppercase">
                    CATEGORIES <span className="text-red-600 mx-1 font-bold">/</span>{" "}
                    <span className="font-bold text-slate-400 normal-case tracking-normal">
                      カテゴリー
                    </span>
                  </span>
                </div>

                <div className="space-y-0.5">
                  {categories.map((cat) => (
                    <DropdownMenuItem
                      key={cat.name}
                      asChild
                      className="group/item rounded-xl cursor-pointer px-3 py-2.5 focus:bg-slate-50 focus:text-slate-950 transition-colors"
                    >
                      <Link href={cat.href} className="flex w-full items-center justify-between">
                        <span className="flex items-center gap-2.5 text-sm font-semibold text-slate-700 group-hover/item:text-slate-950">
                          <span className="h-1.5 w-1.5 rounded-full bg-slate-300 group-hover/item:bg-red-600 transition-colors" />
                          {cat.name}
                        </span>
                        <span className="text-[11px] text-slate-400 group-hover/item:text-slate-600 font-medium tracking-wide bg-slate-50 group-hover/item:bg-white px-2 py-0.5 rounded-md border border-slate-100 transition-colors">
                          {cat.japanese}
                        </span>
                      </Link>
                    </DropdownMenuItem>
                  ))}
                </div>

                <DropdownMenuSeparator className="my-1.5 bg-slate-100" />

                <DropdownMenuItem
                  asChild
                  className="rounded-xl cursor-pointer px-3 py-2 focus:bg-slate-900 focus:text-white text-slate-700 transition-colors"
                >
                  <Link href="/products" className="flex w-full items-center justify-between text-xs font-bold uppercase tracking-wider">
                    <span>Explore All Gear</span>
                    <ChevronRight className="h-3.5 w-3.5" />
                  </Link>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </nav>

          {/* RIGHT SIDEBAR CONTROLS: Notification, Wishlist, Cart, Profile */}
          <div className="flex items-center gap-1 sm:gap-2">
            {!loading && currentUser && (
              <NotificationCenter
                roundedTrigger
                onUnreadCountChange={handleUnreadNotificationsCountChange}
              />
            )}

            {/* Wishlist Icon with Counter Badge */}
            {!loading && currentUser && (
              <m.div
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.92 }}
                transition={SPRING_TACTILE}
                className="hidden lg:inline-block"
              >
                <Link href="/account/wishlist" className={cn("relative inline-flex h-10 w-10 items-center justify-center rounded-full transition-colors", isWishlistActive ? "bg-slate-200/90 text-slate-950" : "hover:bg-slate-200/75 active:bg-slate-200")}>
                  <Button
                    variant="ghost"
                    size="icon"
                    className={cn(
                      "relative h-10 w-10 rounded-full transition-colors",
                      isWishlistActive
                        ? "hover:bg-transparent"
                        : "hover:bg-slate-200/75 active:bg-slate-200"
                    )}
                    title="Wishlist"
                    aria-label="Wishlist"
                  >
                    <Heart className="h-5 w-5 text-slate-700" />
                    {wishlistCount > 0 && (
                      <m.span
                        key={wishlistCount}
                        initial={{ scale: 0.5, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        transition={SPRING_TACTILE}
                        className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center px-1 rounded-full bg-red-600 text-[10px] font-bold text-white border-2 border-white shadow-sm"
                      >
                        {wishlistCount > 99 ? "99+" : wishlistCount}
                      </m.span>
                    )}
                  </Button>
                </Link>
              </m.div>
            )}

            {/* Cart Icon with Fixed Colored Badge */}
            <m.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.92 }} transition={SPRING_TACTILE}>
              <Link href="/cart">
                <Button
                  variant="ghost"
                  size="icon"
                  className={cn(
                    "relative h-10 w-10 rounded-full transition-colors",
                    isCartActive
                      ? "bg-slate-200/90 text-slate-950 hover:bg-slate-200/90"
                      : "hover:bg-slate-200/75 active:bg-slate-200"
                  )}
                  title="Cart"
                  aria-label="Cart"
                >
                  <ShoppingCart className="h-5 w-5 text-slate-700" />
                  {cartCount > 0 && (
                    <m.span
                      key={cartCount}
                      initial={{ scale: 0.5, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={SPRING_TACTILE}
                      className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center px-1 rounded-full bg-red-600 text-[10px] font-bold text-white border-2 border-white shadow-sm"
                    >
                      {cartCount > 99 ? "99+" : cartCount}
                    </m.span>
                  )}
                </Button>
              </Link>
            </m.div>

            {/* Desktop User Profile Dropdown */}
            {!loading && currentUser && (
              <DropdownMenu open={accountMenuOpen} onOpenChange={setAccountMenuOpen}>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className={cn(
                      "hidden lg:flex h-10 w-10 rounded-full transition-colors",
                      isAccountActive || accountMenuOpen
                        ? "bg-slate-200/90 text-slate-950 hover:bg-slate-200/90"
                        : "hover:bg-slate-200/75"
                    )}
                    title="Account Menu"
                    aria-label="Account Menu"
                  >
                    <m.span
                      whileHover={{ scale: 1.06 }}
                      whileTap={{ scale: 0.92 }}
                      transition={SPRING_TACTILE}
                      className="inline-flex items-center justify-center"
                    >
                      <User className="h-5 w-5 text-slate-700" />
                    </m.span>
                  </Button>
                </DropdownMenuTrigger>

                <DropdownMenuContent
                  align="end"
                  sideOffset={8}
                  className="w-64 p-2 rounded-2xl bg-white/95 backdrop-blur-md border border-slate-200/80 shadow-xl shadow-slate-900/5"
                >
                  <div className="flex items-center gap-3 px-3 py-2.5 rounded-xl bg-slate-50/90 border border-slate-100 mb-1.5">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-900 text-xs font-bold text-white shadow-sm">
                      {userInitial}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-slate-900 truncate">{displayName}</p>
                      <p className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider mt-0.5">
                        {displayRole}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-0.5">
                    <DropdownMenuItem
                      asChild
                      className={cn(
                        "rounded-xl cursor-pointer px-3 py-2.5 focus:bg-slate-100/80 focus:text-slate-950 transition-colors",
                        isProfileActive && "bg-slate-100/90 text-slate-950 font-semibold [&_svg]:text-red-600"
                      )}
                    >
                      <Link href="/account" className="flex w-full items-center justify-between text-sm text-slate-700 font-medium">
                        <span className="flex items-center gap-2.5">
                          <User className="h-4 w-4 text-slate-400" />
                          <span>Profile</span>
                        </span>
                        <span className="text-[10px] text-slate-400 font-medium">会員</span>
                      </Link>
                    </DropdownMenuItem>

                    <DropdownMenuItem
                      asChild
                      className={cn(
                        "rounded-xl cursor-pointer px-3 py-2.5 focus:bg-slate-100/80 focus:text-slate-950 transition-colors",
                        isOrdersActive && "bg-slate-100/90 text-slate-950 font-semibold [&_svg]:text-red-600"
                      )}
                    >
                      <Link href="/account/orders" className="flex w-full items-center justify-between text-sm text-slate-700 font-medium">
                        <span className="flex items-center gap-2.5">
                          <Package className="h-4 w-4 text-slate-400" />
                          <span>My Orders</span>
                        </span>
                        <span className="flex items-center gap-1.5">
                          <span className="text-[10px] text-slate-400 font-medium">注文</span>
                          {activeOrdersCount > 0 && (
                            <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-red-50 border border-red-100 px-1.5 text-[10px] font-bold text-red-600">
                              {activeOrdersCount > 99 ? "99+" : activeOrdersCount}
                            </span>
                          )}
                        </span>
                      </Link>
                    </DropdownMenuItem>

                    <DropdownMenuItem
                      asChild
                      className={cn(
                        "rounded-xl cursor-pointer px-3 py-2.5 focus:bg-slate-100/80 focus:text-slate-950 transition-colors",
                        isWishlistActive && "bg-slate-100/90 text-slate-950 font-semibold [&_svg]:text-red-600"
                      )}
                    >
                      <Link href="/account/wishlist" className="flex w-full items-center justify-between text-sm text-slate-700 font-medium">
                        <span className="flex items-center gap-2.5">
                          <Heart className="h-4 w-4 text-slate-400" />
                          <span>Wishlist</span>
                        </span>
                        <span className="flex items-center gap-1.5">
                          <span className="text-[10px] text-slate-400 font-medium">保存</span>
                          {wishlistCount > 0 && (
                            <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-red-50 border border-red-100 px-1.5 text-[10px] font-bold text-red-600">
                              {wishlistCount > 99 ? "99+" : wishlistCount}
                            </span>
                          )}
                        </span>
                      </Link>
                    </DropdownMenuItem>

                    <DropdownMenuItem
                      asChild
                      className={cn(
                        "rounded-xl cursor-pointer px-3 py-2.5 focus:bg-slate-100/80 focus:text-slate-950 transition-colors",
                        isNotificationsActive && "bg-slate-100/90 text-slate-950 font-semibold [&_svg]:text-red-600"
                      )}
                    >
                      <Link href="/account/notifications" className="flex w-full items-center justify-between text-sm text-slate-700 font-medium">
                        <span className="flex items-center gap-2.5">
                          <Bell className="h-4 w-4 text-slate-400" />
                          <span>Notifications</span>
                        </span>
                        <span className="flex items-center gap-1.5">
                          <span className="text-[10px] text-slate-400 font-medium">通知</span>
                          {unreadNotificationsCount > 0 && (
                            <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-red-50 border border-red-100 px-1.5 text-[10px] font-bold text-red-600">
                              {unreadNotificationsCount > 99 ? "99+" : unreadNotificationsCount}
                            </span>
                          )}
                        </span>
                      </Link>
                    </DropdownMenuItem>

                    <DropdownMenuItem
                      asChild
                      className={cn(
                        "rounded-xl cursor-pointer px-3 py-2.5 focus:bg-slate-100/80 focus:text-slate-950 transition-colors",
                        isSettingsActive && "bg-slate-100/90 text-slate-950 font-semibold [&_svg]:text-red-600"
                      )}
                    >
                      <Link href="/account/settings" className="flex w-full items-center justify-between text-sm text-slate-700 font-medium">
                        <span className="flex items-center gap-2.5">
                          <Settings className="h-4 w-4 text-slate-400" />
                          <span>Settings</span>
                        </span>
                        <span className="text-[10px] text-slate-400 font-medium">設定</span>
                      </Link>
                    </DropdownMenuItem>
                  </div>

                  <DropdownMenuSeparator className="my-1.5 bg-slate-100" />
                  <LogoutDropdownItem className="text-red-600 focus:bg-red-50 focus:text-red-600 rounded-xl cursor-pointer px-3 py-2.5 text-sm font-semibold transition-colors [&_svg]:!text-red-600" />
                </DropdownMenuContent>
              </DropdownMenu>
            )}

            {/* Desktop Fallback Guest Sign In Button */}
            {!loading && !currentUser && (
              <m.div
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.96 }}
                transition={SPRING_TACTILE}
                className="hidden lg:inline-block ml-1"
              >
                <Link href="/auth/login">
                  <Button size="sm" className="bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-full px-5 h-9 shadow-sm text-xs tracking-wide transition-colors">
                    Sign In
                  </Button>
                </Link>
              </m.div>
            )}
          </div>
        </div>
      </div>

      {/* Scroll Progress Indicator Bar */}
      <m.div
        aria-hidden="true"
        style={{ scaleX }}
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] origin-left bg-gradient-to-r from-red-600 via-red-500 to-[#FFE600]"
      />
    </header>
  );
}