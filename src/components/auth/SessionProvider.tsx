"use client";

import React, { createContext, useContext } from "react";
import type { UserRole } from "@/lib/auth/rbac";

export interface ClientSessionUser {
  userId: string;
  email: string;
  fullName: string;
  role: UserRole;
  companyId: string | null;
  companyName: string | null;
  companyCurrency: string;
  unreadNotifications: number;
}

const SessionContext = createContext<ClientSessionUser | null>(null);

export function SessionProvider({
  user,
  children,
}: {
  user: ClientSessionUser;
  children: React.ReactNode;
}) {
  return <SessionContext.Provider value={user}>{children}</SessionContext.Provider>;
}

export function useSessionUser(): ClientSessionUser | null {
  return useContext(SessionContext);
}
