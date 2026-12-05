import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { maskEmail } from "@/lib/account/mask-contact";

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
  const maskedEmail = email ? maskEmail(email) : "";

  return (
    <section className="relative overflow-hidden rounded-2xl border border-slate-200/60 bg-white p-5 shadow-sm sm:p-6">
      <span
        aria-hidden="true"
        className="pointer-events-none absolute left-6 top-0 h-[2px] w-12 select-none bg-red-600"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-5 right-6 select-none text-[84px] font-black leading-none text-slate-100/80"
      >
        身
      </span>

      <div className="relative z-10 flex flex-col items-center justify-between gap-4 sm:flex-row">
        <div className="flex flex-col items-center gap-4 text-center sm:flex-row sm:text-left">
          <div className="relative shrink-0">
            <Avatar className="h-16 w-16 rounded-full border-4 border-white shadow-md ring-1 ring-slate-200/80 sm:h-20 sm:w-20">
              <AvatarFallback className="bg-slate-950 font-heading text-lg font-bold tracking-wider text-white sm:text-xl">
                {initials || "U"}
              </AvatarFallback>
            </Avatar>
            <span
              aria-hidden="true"
              className="absolute bottom-0.5 right-0.5 h-3.5 w-3.5 rounded-full border-2 border-white bg-red-600"
            />
          </div>

          <div className="min-w-0">
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">
              MEMBER IDENTITY
            </p>
            <h2 className="mt-0.5 truncate font-heading text-xl font-bold tracking-tight text-slate-950 sm:text-2xl">
              {displayName || fullName || "User"}
            </h2>
            {fullName && displayName !== fullName && (
              <p className="mt-0.5 truncate text-xs font-medium text-slate-500">
                {fullName}
              </p>
            )}
            <p className="mt-1 truncate font-mono text-xs text-slate-500">
              {maskedEmail}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 flex-col items-center gap-1.5 sm:items-end">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200/80 bg-slate-50 px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-slate-700">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            Account Active
          </span>
          <span className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
            HIKARU BOUKEN // PASS
          </span>
        </div>
      </div>
    </section>
  );
}