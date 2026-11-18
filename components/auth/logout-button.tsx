"use client";

import { useState } from "react";
import { LogOut, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

interface LogoutButtonProps {
  variant?: "default" | "destructive" | "outline" | "secondary" | "ghost" | "link";
  size?: "default" | "sm" | "lg" | "icon";
  className?: string;
  children?: React.ReactNode;
  showIcon?: boolean;
  redirectTo?: string;
}

export function LogoutButton({
  variant = "ghost",
  size = "default",
  className,
  children,
  showIcon = true,
  redirectTo,
}: LogoutButtonProps) {
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const handleLogout = async (e: React.MouseEvent) => {
    e.preventDefault();

    if (isLoggingOut) return;

    setIsLoggingOut(true);

    toast.loading("Signing out...", { id: "logout" });

    // IMPORTANT:
    // gunakan full page navigation
    // agar auth context & app router reset total
    window.location.href = redirectTo || "/auth/logout";
  };

  return (
    <Button
      variant={variant}
      size={size}
      className={cn(
        "group transition-all duration-200",
        isLoggingOut && "opacity-70 cursor-not-allowed",
        className
      )}
      onClick={handleLogout}
      disabled={isLoggingOut}
    >
      {isLoggingOut ? (
        <>
          <Loader2 className="h-4 w-4 animate-spin mr-2" />
          Signing out...
        </>
      ) : (
        <>
          {showIcon && <LogOut className="h-4 w-4 mr-2 transition-transform duration-200 group-hover:-translate-x-0.5" />}
          {children || "Sign Out"}
        </>
      )}
    </Button>
  );
}

// Dropdown menu version for use in dropdowns
export function LogoutDropdownItem({ className }: { className?: string }) {
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const handleLogout = async (e: React.MouseEvent) => {
    e.preventDefault();

    if (isLoggingOut) return;

    setIsLoggingOut(true);

    toast.loading("Signing out...", { id: "logout" });

    window.location.href = "/auth/logout";
  };

  return (
    <button
      className={cn(
        "relative flex w-full cursor-default select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none transition-colors",
        "focus:bg-accent focus:text-accent-foreground hover:bg-destructive/10 hover:text-destructive",
        "text-destructive",
        isLoggingOut && "opacity-70 cursor-not-allowed",
        className
      )}
      onClick={handleLogout}
      disabled={isLoggingOut}
    >
      {isLoggingOut ? (
        <>
          <Loader2 className="h-4 w-4 animate-spin mr-2" />
          Signing out...
        </>
      ) : (
        <>
          <LogOut className="h-4 w-4 mr-2 transition-all group-hover:text-white group-hover:stroke-white" />
          Sign Out
        </>
      )}
    </button>
  );
}

// Link version for mobile menu
export function LogoutLink({ 
  className, 
  children,
  redirectTo,
  onClick 
}: { 
  className?: string;
  children?: React.ReactNode;
  redirectTo?: string;
  onClick?: () => void;
}) {
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const handleLogout = async (e: React.MouseEvent) => {
    e.preventDefault();

    if (isLoggingOut) return;

    setIsLoggingOut(true);

    toast.loading("Signing out...", { id: "logout" });

    window.location.href = redirectTo || "/auth/logout";
  };

  return (
    <button
      className={cn(
        "group flex items-center justify-center gap-2 w-full py-2.5 px-4 rounded-md text-sm font-medium text-neutral-600 border border-neutral-200 hover:bg-red-50 hover:text-[#E10600] hover:border-red-200 transition-all duration-200",
        isLoggingOut && "opacity-70 cursor-not-allowed",
        className
      )}
      onClick={handleLogout}
      disabled={isLoggingOut}
    >
      {isLoggingOut ? (
        <>
          <Loader2 className="h-4 w-4 animate-spin" />
          Signing out...
        </>
      ) : (
        <>
          <LogOut className="h-4 w-4 transition-transform duration-200 group-hover:-translate-x-0.5" />
          {children || "Sign Out"}
        </>
      )}
    </button>
  );
}
