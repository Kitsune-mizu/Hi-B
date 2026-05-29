"use client";

import { useState } from "react";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ShieldCheck, Lock, User, Shield, History, Save, X } from "lucide-react";
import { PaymentMethodsList } from "@/components/account/payment-methods-list";
import type { SavedPaymentMethod } from "@/lib/types";

interface SettingsContentProps {
  initialUser: any;
  userProfile: any;
  initialPaymentMethods: SavedPaymentMethod[];
  loginHistory: any[];
  passwordHistory: any[];
}

export function SettingsContent({
  initialUser,
  userProfile,
  initialPaymentMethods,
  loginHistory,
  passwordHistory,
}: SettingsContentProps) {
  const [paymentMethods, setPaymentMethods] = useState<SavedPaymentMethod[]>(
    initialPaymentMethods,
  );

  // Profile editing state
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [profileData, setProfileData] = useState({
    name: userProfile?.name || "",
    phone: userProfile?.phone || "",
    address: userProfile?.address || "",
  });
  const [isSaving, setIsSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);

  const handlePaymentMethodAdded = async () => {
    const response = await fetch("/api/payment-methods");
    if (response.ok) {
      const methods = await response.json();
      setPaymentMethods(methods);
    }
  };

  const handleProfileSave = async () => {
    try {
      setIsSaving(true);
      setSaveMessage(null);

      // Only send fields that have values (partial update)
      const updateData: any = {};
      if (profileData.name.trim()) updateData.name = profileData.name.trim();
      if (profileData.phone.trim()) updateData.phone = profileData.phone.trim();
      if (profileData.address.trim()) updateData.address = profileData.address.trim();

      const response = await fetch("/api/user/profile", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(updateData),
      });

      if (!response.ok) {
        throw new Error("Failed to update profile");
      }

      setSaveMessage({ type: 'success', text: "Profile updated successfully!" });
      setIsEditingProfile(false);
      
      // Refresh the page to show updated data
      setTimeout(() => window.location.reload(), 1000);
    } catch (error) {
      setSaveMessage({ type: 'error', text: "Failed to update profile. Please try again." });
    } finally {
      setIsSaving(false);
    }
  };

  const handleProfileCancel = () => {
    // Reset to original values
    setProfileData({
      name: userProfile?.name || "",
      phone: userProfile?.phone || "",
      address: userProfile?.address || "",
    });
    setIsEditingProfile(false);
    setSaveMessage(null);
  };

  return (
    <div className="space-y-6">
      {/* Account Info */}
      <Card className="border-slate-200/60 shadow-sm rounded-2xl bg-white overflow-hidden">
        <CardHeader className="pb-2">
          <CardTitle className="text-xs font-black text-slate-900 tracking-tight flex items-center uppercase">
            <User className="h-4 w-4 text-slate-400 mr-1.5 shrink-0" />
            ACCOUNT INFORMATION <span className="text-red-600 mx-1.5 font-normal normal-case">/</span> <span className="normal-case font-medium text-slate-500">アカウント情報</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-4">
          <div className="bg-slate-50 border border-slate-100 rounded-xl p-4">
            {saveMessage && (
              <div className={`mb-4 p-3 rounded-xl text-xs font-semibold ${saveMessage.type === 'success' ? 'bg-emerald-50 text-emerald-700 border border-emerald-100' : 'bg-red-50 text-red-700 border border-red-100'}`}>
                {saveMessage.text}
              </div>
            )}
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">Full Name</p>
                {isEditingProfile ? (
                  <Input
                    value={profileData.name}
                    onChange={(e) => setProfileData({ ...profileData, name: e.target.value })}
                    placeholder="Enter your full name"
                    className="h-9 text-xs font-medium border-slate-200 bg-white"
                  />
                ) : (
                  <p className="text-sm font-semibold text-slate-800">{userProfile?.name || "—"}</p>
                )}
              </div>
              <div>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">Email Address</p>
                <p className="text-sm font-semibold text-slate-800">{initialUser?.email}</p>
              </div>
              <div>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">Phone Number</p>
                {isEditingProfile ? (
                  <Input
                    value={profileData.phone}
                    onChange={(e) => setProfileData({ ...profileData, phone: e.target.value })}
                    placeholder="Enter your phone number"
                    className="h-9 text-xs font-medium border-slate-200 bg-white"
                  />
                ) : (
                  <p className="text-sm font-semibold text-slate-800">{userProfile?.phone || "—"}</p>
                )}
              </div>
              <div>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">Last Sign In Activity</p>
                <p className="text-sm font-semibold text-slate-700">
                  {initialUser?.last_sign_in_at
                    ? new Date(initialUser.last_sign_in_at).toLocaleString()
                    : "N/A"}
                </p>
              </div>
              <div className="sm:col-span-2">
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">Address</p>
                {isEditingProfile ? (
                  <Input
                    value={profileData.address}
                    onChange={(e) => setProfileData({ ...profileData, address: e.target.value })}
                    placeholder="Enter your address"
                    className="h-9 text-xs font-medium border-slate-200 bg-white"
                  />
                ) : (
                  <p className="text-sm font-semibold text-slate-800">{userProfile?.address || "—"}</p>
                )}
              </div>
            </div>

            {isEditingProfile && (
              <div className="flex gap-2 mt-4 pt-4 border-t border-slate-200">
                <Button
                  onClick={handleProfileSave}
                  disabled={isSaving}
                  className="h-9 px-4 rounded-xl text-xs font-bold uppercase tracking-wider bg-slate-900 hover:bg-slate-800 text-white"
                >
                  {isSaving ? (
                    <>Saving...</>
                  ) : (
                    <>
                      <Save className="h-3.5 w-3.5 mr-1.5" />
                      Save Changes
                    </>
                  )}
                </Button>
                <Button
                  onClick={handleProfileCancel}
                  disabled={isSaving}
                  variant="outline"
                  className="h-9 px-4 rounded-xl text-xs font-bold uppercase tracking-wider border-slate-200 text-slate-600 hover:bg-slate-50"
                >
                  <X className="h-3.5 w-3.5 mr-1.5" />
                  Cancel
                </Button>
              </div>
            )}

            {!isEditingProfile && (
              <Button
                onClick={() => setIsEditingProfile(true)}
                className="mt-4 h-9 px-4 rounded-xl text-xs font-bold uppercase tracking-wider border-slate-200 text-slate-600 hover:bg-slate-50"
                variant="outline"
              >
                Edit Profile
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Payment Methods */}
      <Card className="border-slate-200/60 shadow-sm rounded-2xl bg-white overflow-hidden">
        <CardHeader className="pb-2">
          <CardTitle className="text-xs font-black text-slate-900 tracking-tight flex items-center uppercase">
            PAYMENT METHODS <span className="text-red-600 mx-1.5 font-normal normal-case">/</span> <span className="normal-case font-medium text-slate-500">決済方法</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-2">
          <PaymentMethodsList
            methods={paymentMethods}
            onMethodAdded={handlePaymentMethodAdded}
          />
        </CardContent>
      </Card>

      {/* Security & Password History */}
      <Card className="border-slate-200/60 shadow-sm rounded-2xl bg-white overflow-hidden">
        <CardHeader className="pb-2">
          <CardTitle className="text-xs font-black text-slate-900 tracking-tight flex items-center uppercase">
            <Shield className="h-4 w-4 text-slate-400 mr-1.5 shrink-0" />
            SECURITY SETTINGS <span className="text-red-600 mx-1.5 font-normal normal-case">/</span> <span className="normal-case font-medium text-slate-500">セキュリティ</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 pt-3">
          <Alert className="bg-red-50/30 border-red-100 rounded-xl flex items-start p-3.5">
            <ShieldCheck className="h-4 w-4 text-red-600 mt-0.5" />
            <AlertDescription className="text-xs font-medium text-slate-600 ml-2 leading-relaxed">
              Keep your account credentials confidential. Update your password periodically to safeguard your transactions.
            </AlertDescription>
          </Alert>

          <div className="border-t border-dashed border-slate-100 pt-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                  <Lock className="h-3.5 w-3.5 text-slate-400" />
                  Update Security Password
                </h4>
                <p className="text-[11px] font-medium text-slate-400 mt-0.5">
                  Ensure a strong combination of keys to prevent unauthorized profile breaches.
                </p>
              </div>
              <Link href="/auth/change-password" className="w-full sm:w-auto">
                <Button variant="outline" className="w-full sm:w-auto border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900 h-9 rounded-xl text-xs font-bold uppercase tracking-wider transition-colors shadow-sm">
                  Change Password
                </Button>
              </Link>
            </div>
          </div>

          <div className="border-t border-dashed border-slate-100 pt-4">
            <div className="text-xs font-medium text-slate-400 leading-relaxed">
              <p className="mb-3">Last password change:</p>
              <div className="space-y-2 mt-1">
                {passwordHistory && passwordHistory.length > 0 ? (
                  <div className="flex justify-between items-center py-2.5 px-3.5 border border-slate-100 bg-slate-50/60 rounded-xl text-slate-700 hover:bg-slate-50/90 transition-colors">
                    <span className="font-bold uppercase tracking-wider text-[10px] text-slate-400 select-none">
                      PASSWORD CHANGED
                    </span>

                    <span className="font-mono font-bold text-slate-800 text-xs">
                      {new Date(passwordHistory[0].created_at).toLocaleString()}
                    </span>
                  </div>
                ) : (
                  <div className="flex justify-center items-center py-5 px-3 border border-dashed border-slate-200 rounded-xl text-slate-400">
                    <span className="text-xs font-medium uppercase tracking-wider">No password change history available</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Login History */}
      <Card className="border-slate-200/60 shadow-sm rounded-2xl bg-white overflow-hidden">
        <CardHeader className="pb-2">
          <CardTitle className="text-xs font-black text-slate-900 tracking-tight flex items-center uppercase">
            <History className="h-4 w-4 text-slate-400 mr-1.5 shrink-0" />
            LOGIN HISTORY <span className="text-red-600 mx-1.5 font-normal normal-case">/</span> <span className="normal-case font-medium text-slate-500">ログイン履歴</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-2">
          <div className="text-xs font-medium text-slate-400 leading-relaxed">
            <div className="space-y-2 mt-1">
              {loginHistory && loginHistory.length > 0 ? (
                loginHistory.map((login, index) => (
                  <div
                    key={login.id}
                    className="flex justify-between items-center py-2.5 px-3.5 border border-slate-100 bg-slate-50/60 rounded-xl text-slate-700 hover:bg-slate-50/90 transition-colors"
                  >
                    <span className="font-bold uppercase tracking-wider text-[10px] text-slate-400 select-none">
                      LOGIN ACCESS {index + 1}
                    </span>

                    <span className="font-mono font-bold text-slate-800 text-xs">
                      {new Date(login.created_at).toLocaleString()}
                    </span>
                  </div>
                ))
              ) : (
                <div className="flex justify-center items-center py-5 px-3 border border-dashed border-slate-200 rounded-xl text-slate-400">
                  <span className="text-xs font-medium uppercase tracking-wider">No login history available</span>
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}