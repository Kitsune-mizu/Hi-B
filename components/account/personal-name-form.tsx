"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { updateProfileNames } from "@/app/actions/profile-settings";
import { useAuth } from "@/contexts/auth-context";

interface PersonalNameFormProps {
  initialFullName: string;
  initialDisplayName: string;
}

export function PersonalNameForm({
  initialFullName,
  initialDisplayName,
}: PersonalNameFormProps) {
  const router = useRouter();
  const { retryAuth } = useAuth();
  const [savedFullName, setSavedFullName] = useState(initialFullName);
  const [savedDisplayName, setSavedDisplayName] = useState(initialDisplayName);
  const [fullName, setFullName] = useState(initialFullName);
  const [displayName, setDisplayName] = useState(initialDisplayName);
  const [isSaving, setIsSaving] = useState(false);
  const isDirty =
    fullName !== savedFullName || displayName !== savedDisplayName;

  const handleCancel = () => {
    setFullName(savedFullName);
    setDisplayName(savedDisplayName);
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSaving(true);

    try {
      const result = await updateProfileNames({ fullName, displayName });
      if (result.error) {
        toast.error(result.error);
        return;
      }

      setSavedFullName(fullName.trim());
      setSavedDisplayName(displayName.trim());
      setFullName(fullName.trim());
      setDisplayName(displayName.trim());
      await retryAuth();
      router.refresh();
      toast.success("Profile names updated.");
    } catch {
      toast.error("Could not update your profile names.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label
            htmlFor="profile-full-name"
            className="text-[11px] font-bold uppercase tracking-wider text-slate-600"
          >
            Full Name
          </Label>
          <Input
            id="profile-full-name"
            value={fullName}
            maxLength={100}
            autoComplete="name"
            onChange={(event) => setFullName(event.target.value)}
            placeholder="Enter your full name"
            required
            className="h-11 rounded-xl border-slate-200 focus-visible:ring-slate-950"
          />
          <p className="text-[11px] text-slate-400">
            Your complete name for account and order records.
          </p>
        </div>
        <div className="space-y-2">
          <Label
            htmlFor="profile-display-name"
            className="text-[11px] font-bold uppercase tracking-wider text-slate-600"
          >
            Display Name
          </Label>
          <Input
            id="profile-display-name"
            value={displayName}
            maxLength={60}
            autoComplete="nickname"
            onChange={(event) => setDisplayName(event.target.value)}
            placeholder="How should we call you?"
            required
            className="h-11 rounded-xl border-slate-200 focus-visible:ring-slate-950"
          />
          <p className="text-[11px] text-slate-400">
            Shown on your profile and in the application header.
          </p>
        </div>
      </div>

      <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
        <Button
          type="button"
          variant="outline"
          onClick={handleCancel}
          disabled={!isDirty || isSaving}
          className="h-10 w-full rounded-full border-slate-200 bg-white px-5 text-xs font-bold uppercase tracking-wider text-slate-700 hover:border-slate-300 hover:bg-slate-100 hover:text-slate-950 sm:h-9 sm:w-auto"
        >
          Cancel
        </Button>
        <Button
          type="submit"
          disabled={!isDirty || isSaving}
          className="h-10 w-full rounded-full bg-slate-950 px-6 text-xs font-bold uppercase tracking-wider text-white hover:bg-slate-800 hover:text-white sm:h-9 sm:w-auto"
        >
          {isSaving ? "Saving..." : "Submit"}
        </Button>
      </div>
    </form>
  );
}