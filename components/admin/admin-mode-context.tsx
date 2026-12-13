"use client";

import { createContext, useContext, type ReactNode } from "react";

const AdminModeContext = createContext<boolean>(true);

export function AdminModeProvider({
  deviceLinkRequired,
  children,
}: {
  deviceLinkRequired: boolean;
  children: ReactNode;
}) {
  return (
    <AdminModeContext.Provider value={deviceLinkRequired}>
      {children}
    </AdminModeContext.Provider>
  );
}

export function useAdminDeviceLinkRequired(): boolean {
  return useContext(AdminModeContext);
}