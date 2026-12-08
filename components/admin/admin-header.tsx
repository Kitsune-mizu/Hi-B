"use client";

import Link from "next/link";
import { useState } from "react";
import { audiowide } from "@/lib/fonts";
import { m } from "motion/react";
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

const CYBER_EASE = [0.22, 1, 0.36, 1] as const;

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
    <header className="sticky top-0 z-50 w-full bg-white/95 backdrop-blur-md border-b border-slate-200/90">
      {/* Top Animated Endfield Laser Strip */}
      <div className="h-[2px] w-full bg-slate-100 flex overflow-hidden">
        <m.div
          initial={{ scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ duration: 0.6, ease: CYBER_EASE }}
          style={{ originX: 0 }}
          className="h-full w-36 bg-[#E10600]"
        />
        <m.div
          initial={{ scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ duration: 0.45, delay: 0.15, ease: CYBER_EASE }}
          style={{ originX: 0 }}
          className="h-full w-10 bg-[#FFE600]"
        />
      </div>

      <div className="max-w-[1600px] mx-auto px-6 lg:px-10">
        <div className="flex h-16 items-center justify-between">
          <div className="flex items-center gap-5">
            <Link href="/admin/dashboard" className="transition-opacity hover:opacity-90">
              <HikaruLogoMinimal />
            </Link>

            <div className="hidden lg:flex items-center gap-2.5 pl-5 border-l border-slate-200/80 font-mono text-[10px] tracking-[0.24em] text-slate-400 uppercase select-none">
              <span className="h-1.5 w-1.5 bg-[#E10600] animate-pulse" />
              <span>NTK-2099 // CTRL-HUB</span>
              <span className="text-slate-300">/</span>
              <span className="font-sans font-bold text-slate-500">管理中枢</span>
            </div>
          </div>

          <div className="flex items-center gap-3 sm:gap-4">
            <div className="hidden sm:inline-flex items-center gap-2 rounded-[8px] bg-slate-50 border border-slate-200/90 px-3 py-1.5 relative select-none">
              <m.span
                initial={{ opacity: 0, x: -3, y: -3 }}
                animate={{ opacity: 1, x: 0, y: 0 }}
                transition={{ duration: 0.4, ease: CYBER_EASE }}
                className="absolute top-1 left-1 h-1.5 w-1.5 rounded-tl-xs border-t border-l border-[#E10600]"
              />
              <m.span
                initial={{ opacity: 0, x: 3, y: 3 }}
                animate={{ opacity: 1, x: 0, y: 0 }}
                transition={{ duration: 0.4, ease: CYBER_EASE }}
                className="absolute bottom-1 right-1 h-1.5 w-1.5 rounded-br-xs border-b border-r border-slate-400"
              />
              <span className={`${audiowide.className} rounded-[4px] bg-[#FFE600] text-black text-[9px] px-1.5 py-0.5 leading-none tracking-widest`}>
                01
              </span>
              <ShieldCheck className="h-3.5 w-3.5 text-[#E10600]" />
              <span className="text-[10px] font-black uppercase tracking-[0.18em] text-slate-900 flex items-center">
                ADMIN AREA
                <span className="text-[#E10600] mx-1.5 font-bold normal-case">/</span>
                <span className="font-bold text-slate-500 normal-case tracking-normal">管理</span>
              </span>
            </div>

            {mounted && user && <NotificationCenter />}

            {mounted && user && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    className="group relative overflow-hidden flex items-center gap-2.5 px-3 hover:bg-slate-100/80 data-[state=open]:bg-slate-100 text-slate-900 transition-colors h-11 rounded-[8px] border border-transparent hover:border-slate-200/80"
                  >
                    <span className="absolute bottom-0 left-0 h-[2px] w-0 bg-[#E10600] transition-all duration-300 group-hover:w-full" />
                    <div className="relative h-8 w-8 rounded-[6px] overflow-hidden bg-slate-950 flex items-center justify-center text-white text-xs font-mono font-bold shrink-0">
                      <span className="absolute top-0 right-0 h-1.5 w-1.5 bg-[#E10600]" />
                      {userInitial}
                    </div>
                    <div className="hidden sm:flex flex-col items-start leading-tight text-left">
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-900">{displayName}</span>
                      <span className="text-[9px] font-mono text-slate-400 font-semibold uppercase tracking-[0.2em]">OP // ADMIN</span>
                    </div>
                    <ChevronDown className="h-3.5 w-3.5 text-slate-400 transition-transform duration-200 group-data-[state=open]:rotate-180 group-data-[state=open]:text-[#E10600]" />
                  </Button>
                </DropdownMenuTrigger>

                <DropdownMenuContent
                  align="end"
                  sideOffset={8}
                  className="w-60 p-2 rounded-[8px] bg-white/95 backdrop-blur-md border border-slate-200 shadow-xl shadow-slate-900/5"
                >
                  <div className="flex items-center gap-3 px-3 py-2.5 rounded-[8px] bg-slate-50 border border-slate-200/80 mb-1.5 relative">
                    <span className="absolute top-0 left-0 h-[2px] w-8 bg-[#E10600]" />
                    <div className="h-9 w-9 rounded-[6px] bg-slate-950 flex items-center justify-center text-white text-xs font-mono font-bold shrink-0">
                      {userInitial}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-black uppercase tracking-wider text-slate-900 truncate">{displayName}</p>
                      <p className="text-[9px] font-mono text-slate-500 font-semibold uppercase tracking-[0.2em] mt-0.5">CLEARANCE // LV.MAX</p>
                    </div>
                  </div>
                  <LogoutDropdownItem className="text-[#E10600] focus:bg-red-50 focus:text-[#E10600] rounded-[6px] cursor-pointer flex gap-2.5 items-center px-3 py-2.5 text-xs font-bold uppercase tracking-wider transition-colors [&_svg]:!text-[#E10600]" />
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
