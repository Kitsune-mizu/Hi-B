"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronDown, ShieldCheck } from "lucide-react";
import { LogoutDropdownItem } from "@/components/auth/logout-button";
import { Button } from "@/components/ui/button";
import { HikaruLogoMinimal } from "@/components/ui/hikaru-logo";
import { NotificationCenter } from "@/components/notifications/notification-center";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

// ─── Types ────────────────────────────────────────────────────────────────────

interface AdminHeaderProps {
  user: {
    id: string;
    name: string | null;
    role: string;
  } | null;
}

// ─── Component ────────────────────────────────────────────────────────────────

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
          <div className="flex items-center gap-4">
            
            {/* Admin Badge */}
            <Badge variant="secondary" className="bg-slate-100 text-slate-700 hover:bg-slate-100 border-slate-200/80 gap-1 hidden sm:inline-flex py-0.5">
              <ShieldCheck className="h-3 w-3 text-slate-500" />
              Admin Area
            </Badge>

            {mounted && user && <NotificationCenter />}

            {mounted && user && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    className="flex items-center gap-2.5 px-3 hover:bg-slate-50 text-slate-900 transition-colors h-11 rounded-xl"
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
                    <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
                  </Button>
                </DropdownMenuTrigger>

                <DropdownMenuContent align="end" className="w-56 mt-2 p-1 rounded-xl shadow-lg border-slate-200">
                  <div className="px-3 py-2.5 border-b border-slate-100">
                    <p className="text-sm font-bold text-slate-900 truncate">{displayName}</p>
                    <p className="text-xs text-slate-500 font-medium">Administrator</p>
                  </div>
                  
                  {/* Ikon dipaksa merah dengan [&_svg]:!text-red-600 untuk menghindari override dari tema dropdown */}
                  <LogoutDropdownItem className="text-red-600 focus:bg-red-50 focus:text-red-600 rounded-lg cursor-pointer flex gap-2 items-center px-3 py-2 text-sm font-medium transition-colors [&_svg]:!text-red-600" />
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>

        </div>
      </div>
    </header>
  );
}