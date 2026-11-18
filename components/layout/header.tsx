"use client";

import Link from "next/link";
import { useState, useEffect } from "react";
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
} from "lucide-react";

import {
  LogoutDropdownItem,
  LogoutLink,
} from "@/components/auth/logout-button";

import { Button } from "@/components/ui/button";
import { HikaruLogoMinimal } from "@/components/ui/hikaru-logo";
import { useAuth } from "@/contexts/auth-context";
import { useSessionSync } from "@/hooks/use-session-sync";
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

const categories = [
  { name: "Sandals", href: "/products?category=Sandals", japanese: "サンダル" },
  { name: "Hiking Shoes", href: "/products?category=Hiking+Shoes", japanese: "登山靴" },
  { name: "Backpacks", href: "/products?category=Backpacks", japanese: "バックパック" },
  { name: "Jackets", href: "/products?category=Jackets", japanese: "ジャケット" },
  { name: "Outdoor Equipment", href: "/products?category=Equipment", japanese: "装備" },
];

export function Header({ cartCount = 0 }: HeaderProps) {
  const { user: currentUser, loading } = useAuth();
  useSessionSync();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [categoriesExpanded, setCategoriesExpanded] = useState(false);

  const userInitial = (currentUser?.name ?? "U").charAt(0).toUpperCase();
  const displayName = currentUser?.name ?? "User";
  const displayRole = "Customer";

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
                  <Button variant="ghost" size="icon" className="h-10 w-10 rounded-xl hover:bg-slate-50">
                    <Menu className="h-5 w-5 text-slate-700" />
                  </Button>
                </SheetTrigger>

                <SheetContent side="left" className="flex w-[310px] flex-col p-0 border-r border-slate-200">
                  <SheetTitle className="sr-only">Navigation Menu</SheetTitle>
                  <SheetDescription className="sr-only">Main navigation links</SheetDescription>

                  {/* Mobile Drawer Header Accent */}
                  <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-5 bg-slate-50/50">
                    <HikaruLogoMinimal />
                    <div className="flex flex-col leading-none">
                      <span className="text-xs font-black tracking-[0.15em] text-slate-900">HIKARU</span>
                      <span className="text-[9px] font-bold tracking-widest text-slate-600 mt-1">冒険 BOUKEN</span>
                    </div>
                  </div>

                  {/* Mobile Drawer User Info */}
                  {!loading && currentUser && (
                    <div className="flex items-center gap-3 border-b border-slate-100 bg-slate-50 px-5 py-4">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-900 text-sm font-semibold text-white shadow-sm">
                        {userInitial}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-slate-900">{displayName}</p>
                        <p className="text-[10px] font-medium text-slate-400 uppercase tracking-wide">{displayRole}</p>
                      </div>
                    </div>
                  )}

                  {/* Mobile Drawer Navigation List */}
                  <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
                    <Link
                      href="/"
                      onClick={() => setMobileOpen(false)}
                      className="flex items-center gap-3 px-4 py-3 text-sm font-medium text-slate-600 rounded-xl transition-all hover:bg-slate-50 hover:text-slate-900"
                    >
                      <Home className="h-4 w-4 text-slate-400" />
                      Home
                    </Link>

                    <Link
                      href="/products"
                      onClick={() => setMobileOpen(false)}
                      className="flex items-center gap-3 px-4 py-3 text-sm font-medium text-slate-600 rounded-xl transition-all hover:bg-slate-50 hover:text-slate-900"
                    >
                      <Grid className="h-4 w-4 text-slate-400" />
                      Shop All
                    </Link>

                    {/* Mobile Drawer Categories Sublist */}
                    <div className="space-y-0.5">
                      <button
                        onClick={() => setCategoriesExpanded((v) => !v)}
                        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-sm font-medium text-slate-600 rounded-xl transition-all hover:bg-slate-50 hover:text-slate-900"
                      >
                        <div className="flex items-center gap-3">
                          <Package className="h-4 w-4 text-slate-400" />
                          Categories
                        </div>
                        <ChevronRight className={cn("h-4 w-4 text-slate-400 transition-transform duration-200", categoriesExpanded && "rotate-90")} />
                      </button>

                      {categoriesExpanded && (
                        <div className="mt-1 mx-2 bg-slate-50 rounded-xl border border-slate-100 overflow-hidden py-1">
                          {categories.map((cat) => (
                            <Link
                              key={cat.name}
                              href={cat.href}
                              onClick={() => setMobileOpen(false)}
                              className="flex items-center justify-between px-6 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
                            >
                              <span>{cat.name}</span>
                              <span className="text-[10px] text-slate-400 font-light">{cat.japanese}</span>
                            </Link>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Logged In Drawer Quick Links */}
                    {!loading && currentUser && (
                      <div className="pt-2 mt-2 border-t border-slate-100 space-y-1">
                        <Link
                          href="/account"
                          onClick={() => setMobileOpen(false)}
                          className="flex items-center gap-3 px-4 py-3 text-sm font-medium text-slate-600 rounded-xl transition-all hover:bg-slate-50 hover:text-slate-900"
                        >
                          <User className="h-4 w-4 text-slate-400" />
                          My Account
                        </Link>

                        <Link
                          href="/account/orders"
                          onClick={() => setMobileOpen(false)}
                          className="flex items-center gap-3 px-4 py-3 text-sm font-medium text-slate-600 rounded-xl transition-all hover:bg-slate-50 hover:text-slate-900"
                        >
                          <Package className="h-4 w-4 text-slate-400" />
                          Orders
                        </Link>

                        <Link
                          href="/account/wishlist"
                          onClick={() => setMobileOpen(false)}
                          className="flex items-center gap-3 px-4 py-3 text-sm font-medium text-slate-600 rounded-xl transition-all hover:bg-slate-50 hover:text-slate-900"
                        >
                          <Heart className="h-4 w-4 text-slate-400" />
                          Wishlist
                        </Link>
                      </div>
                    )}
                  </nav>

                  {/* Mobile Drawer Logout/Sign In Area */}
                  <div className="border-t border-slate-100 p-4 bg-slate-50/50">
                    {!loading ? (
                      currentUser ? (
                        <div onClick={() => setMobileOpen(false)} className="rounded-lg overflow-hidden">
                          <LogoutLink />
                        </div>
                      ) : (
                        <Link href="/auth/login" onClick={() => setMobileOpen(false)}>
                          <Button className="w-full bg-slate-900 hover:bg-slate-800 text-white rounded-xl h-10 font-semibold text-sm">
                            Sign In
                          </Button>
                        </Link>
                      )
                    ) : null}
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
          <nav className="hidden items-center gap-8 lg:flex">
            <Link href="/" className="text-sm font-semibold text-slate-600 hover:text-slate-900 transition-colors">
              Home
            </Link>

            <Link href="/products" className="text-sm font-semibold text-slate-600 hover:text-slate-900 transition-colors">
              Shop All
            </Link>

            {/* Categories Mega Dropdown Menu */}
            <DropdownMenu>
              <DropdownMenuTrigger className="flex items-center gap-1 text-sm font-semibold text-slate-600 hover:text-slate-900 transition-colors outline-none">
                Categories
                <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
              </DropdownMenuTrigger>

              <DropdownMenuContent className="w-64 p-1 mt-1 rounded-xl shadow-lg border-slate-200">
                {categories.map((cat) => (
                  <DropdownMenuItem key={cat.name} asChild className="rounded-lg cursor-pointer focus:bg-slate-50 focus:text-slate-950">
                    <Link href={cat.href} className="flex w-full items-center justify-between px-3 py-2 text-sm font-medium text-slate-700">
                      <span>{cat.name}</span>
                      <span className="text-[10px] text-slate-400 font-normal tracking-wide">{cat.japanese}</span>
                    </Link>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </nav>

          {/* RIGHT SIDEBAR CONTROLS: Notification, Wishlist, Cart, Profile */}
          <div className="flex items-center gap-1 sm:gap-2">
            {!loading && currentUser && <NotificationCenter />}

            {!loading && currentUser && (
              <Link href="/account/wishlist" className="hidden sm:inline-block">
                <Button variant="ghost" size="icon" className="h-10 w-10 rounded-xl hover:bg-slate-50">
                  <Heart className="h-5 w-5 text-slate-700" />
                </Button>
              </Link>
            )}

            {/* Cart Icon with Fixed Colored Badge */}
            <Link href="/cart">
              <Button variant="ghost" size="icon" className="relative h-10 w-10 rounded-xl hover:bg-slate-50">
                <ShoppingCart className="h-5 w-5 text-slate-700" />
                {cartCount > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center p-0.5 rounded-full bg-red-600 text-[10px] font-bold text-white border-2 border-white shadow-sm">
                    {cartCount}
                  </span>
                )}
              </Button>
            </Link>

            {/* Desktop User Sub-Dropdown Profile */}
            {!loading && currentUser && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" className="hidden lg:flex h-10 w-10 rounded-xl hover:bg-slate-50">
                    <User className="h-5 w-5 text-slate-700" />
                  </Button>
                </DropdownMenuTrigger>

                <DropdownMenuContent align="end" className="w-56 mt-1 p-1 rounded-xl shadow-lg border-slate-200">
                  <div className="px-3 py-2.5 border-b border-slate-100 mb-1">
                    <p className="text-sm font-bold text-slate-900 truncate">{displayName}</p>
                    <p className="text-xs text-slate-500 font-medium">{displayRole}</p>
                  </div>

                  {/* Menambahkan focus:text-slate-950 agar teks item menu tetap hitam tegas saat hover/focus */}
                  <DropdownMenuItem asChild className="rounded-lg cursor-pointer focus:bg-slate-50 focus:text-slate-950">
                    <Link href="/account" className="w-full text-slate-700 font-medium">My Account</Link>
                  </DropdownMenuItem>

                  <DropdownMenuItem asChild className="rounded-lg cursor-pointer focus:bg-slate-50 focus:text-slate-950">
                    <Link href="/account/orders" className="w-full text-slate-700 font-medium">Orders</Link>
                  </DropdownMenuItem>

                  <DropdownMenuItem asChild className="rounded-lg cursor-pointer focus:bg-slate-50 focus:text-slate-950">
                    <Link href="/account/wishlist" className="w-full text-slate-700 font-medium">Wishlist</Link>
                  </DropdownMenuItem>

                  <DropdownMenuSeparator className="bg-slate-100" />
                  <LogoutDropdownItem className="text-red-600 focus:bg-red-50 focus:text-red-600 rounded-lg cursor-pointer font-medium [&_svg]:!text-red-600" />
                </DropdownMenuContent>
              </DropdownMenu>
            )}

            {/* Desktop Fallback Guest Sign In Button */}
            {!loading && !currentUser && (
              <Link href="/auth/login" className="hidden lg:inline-block ml-1">
                <Button size="sm" className="bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-xl px-4 h-9 shadow-sm text-xs tracking-wide">
                  Sign In
                </Button>
              </Link>
            )}
          </div>

        </div>
      </div>
    </header>
  );
}