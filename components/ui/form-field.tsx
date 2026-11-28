"use client";

import type { ReactNode } from "react";
import type { FieldError } from "react-hook-form";

interface FormFieldProps {
  label: string;
  htmlFor: string;
  error?: FieldError;
  required?: boolean;
  hint?: string;
  children: ReactNode;
}

export function FormField({
  label,
  htmlFor,
  error,
  required = false,
  hint,
  children,
}: FormFieldProps) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={htmlFor}
          className="block text-xs font-bold uppercase tracking-wider text-slate-700"
        >
          {label}
          {required && (
            <span className="ml-1 text-red-600" aria-hidden="true">
              *
            </span>
          )}
        </label>
        {hint && (
          <span className="font-mono text-[10px] text-slate-400">{hint}</span>
        )}
      </div>

      {children}

      {error?.message && (
        <p
          role="alert"
          className="text-xs font-medium text-red-600 antialiased"
        >
          {error.message}
        </p>
      )}
    </div>
  );
}
