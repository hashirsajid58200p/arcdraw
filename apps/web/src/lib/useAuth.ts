"use client";

import { useCallback, useEffect, useState } from "react";
import type { AuthSession } from "@unamed/shared";
import { apiClient, setClientAuthToken } from "./apiClient";

export function useAuth() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const res = await apiClient.getMe();
      setSession(res.session);
    } catch {
      setSession(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const logout = useCallback(async () => {
    try {
      await apiClient.logout();
    } finally {
      setClientAuthToken(null);
      setSession(null);
    }
  }, []);

  return { session, loading, refresh, logout };
}
