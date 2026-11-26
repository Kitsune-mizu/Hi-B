"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronDown, ShieldCheck } from "lucide-react";
import { LogoutDropdownItem } from "@/components/auth/logout-button";
import { Button } from "@/components/ui/button";
import { HikaruLogoMinimal } from "@/components/ui/hikaru-logo";
import { NotificationCenter } from "@/components/notifications/notification-center";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface AdminHeaderProps {
  user: {
    id: string;
    name: string | null;
    role: string;
  } | null;
}

export function AdminHeader({ user }: AdminHeaderProps) {
  const [mounted] = useState(true);

  const displayName = user?.name ?? "Admin";
  const userInitial = displayName.charAt(0).toUpperCase();

  return (
    <header className="sticky top-0 z-50 w-full bg-white/90 backdrop-blur-md border-b border-slate-200 shadow-sm">
      <div className="max-w-[1600px] mx-auto px-6 lg:px-10">
        <div className="flex h-16 items-center justify-between">
          {/* Left Side: Logo */}
          <div className="flex items-center">
            <Link href="/admin/dashboard" className="transition-opacity hover:opacity-90">
              <HikaruLogoMinimal />
            </Link>
          </div>

          {/* Right Side: Badge + Notifications + Profile */}
          <div className="flex items-center gap-3 sm:gap-4">
            {/* Admin Area Badge */}
            <div className="hidden sm:inline-flex items-center gap-2 rounded-full bg-slate-50/90 border border-slate-200/80 px-3 py-1 shadow-2xs select-none">
              <span className="flex h-4 w-4 items-center justify-center rounded-full bg-red-50 border border-red-100 text-red-600">
                <ShieldCheck className="h-2.5 w-2.5" />
              </span>
              <span className="text-[10px] font-black uppercase tracking-[0.16em] text-slate-800 flex items-center">
                ADMIN AREA
                <span className="text-red-600 mx-1.5 font-bold normal-case">/</span>
                <span className="font-bold text-slate-400 normal-case tracking-normal">
                  管理
                </span>
              </span>
            </div>

            {mounted && user && <NotificationCenter />}

            {mounted && user && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    className="group flex items-center gap-2.5 px-3 hover:bg-slate-50 data-[state=open]:bg-slate-100/80 text-slate-900 transition-colors h-11 rounded-xl"
                  >
                    <div className="h-8 w-8 rounded-full bg-slate-900 flex items-center justify-center text-white text-sm font-semibold shadow-sm shrink-0">
                      {userInitial}
                    </div>

                    <div className="hidden sm:flex flex-col items-start leading-tight text-left">
                      <span className="text-sm font-semibold text-slate-900">
                        {displayName}
                      </span>
                      <span className="text-[10px] text-slate-400 font-medium uppercase tracking-wider">
                        Administrator
                      </span>
                    </div>
                    <ChevronDown className="h-3.5 w-3.5 text-slate-400 transition-transform duration-200 group-data-[state=open]:rotate-180 group-data-[state=open]:text-slate-700" />
                  </Button>
                </DropdownMenuTrigger>

                <DropdownMenuContent
                  align="end"
                  sideOffset={8}
                  className="w-60 p-2 rounded-2xl bg-white/95 backdrop-blur-md border border-slate-200/80 shadow-xl shadow-slate-900/5"
                >
                  <div className="flex items-center gap-3 px-3 py-2.5 rounded-xl bg-slate-50/90 border border-slate-100 mb-1.5">
                    <div className="h-9 w-9 rounded-full bg-slate-900 flex items-center justify-center text-white text-xs font-bold shadow-sm shrink-0">
                      {userInitial}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-slate-900 truncate">{displayName}</p>
                      <p className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider mt-0.5">
                        Administrator
                      </p>
                    </div>
                  </div>

                  <LogoutDropdownItem className="text-red-600 focus:bg-red-50 focus:text-red-600 rounded-xl cursor-pointer flex gap-2.5 items-center px-3 py-2.5 text-sm font-semibold transition-colors [&_svg]:!text-red-600" />
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
