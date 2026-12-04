import { Avatar, AvatarFallback } from "@/components/ui/avatar";

interface ProfileIdentityHeaderProps {
  fullName: string;
  displayName: string;
  email: string;
}

export function ProfileIdentityHeader({
  fullName,
  displayName,
  email,
}: ProfileIdentityHeaderProps) {
  const initials = (displayName || fullName || "U")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");

  return (
    <section className="flex flex-col items-center text-center py-2">
      <div className="relative">
        <Avatar className="h-20 w-20 rounded-full border-4 border-white shadow-md ring-1 ring-slate-200/80">
          <AvatarFallback className="bg-slate-950 font-heading text-xl font-bold tracking-wider text-white">
            {initials || "U"}
          </AvatarFallback>
        </Avatar>
        <span
          aria-hidden="true"
          className="absolute bottom-0.5 right-0.5 h-3.5 w-3.5 rounded-full border-2 border-white bg-red-600"
        />
      </div>

      <h2 className="mt-4 font-heading text-xl font-bold tracking-tight text-slate-950">
        {displayName || fullName || "User"}
      </h2>

      {fullName && displayName !== fullName && (
        <p className="mt-0.5 text-xs font-medium text-slate-500">{fullName}</p>
      )}

      <p className="mt-1 font-mono text-xs text-slate-500">{email}</p>

      <span className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-slate-200/80 bg-slate-50 px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-slate-600">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
        Account Active
      </span>
    </section>
  );
}