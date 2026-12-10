import { createContext, useContext, useCallback } from "react";
import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { getCurrentUser, logoutUser } from "@/lib/auth-fns";

// authQuery — shared TanStack Query options.
// AuthGate.jsx calls context.queryClient.ensureQueryData(authQuery) in beforeLoad.
export const authQuery = queryOptions({
  queryKey: ["auth", "me"],
  queryFn: async () => {
    try {
      const result = await getCurrentUser();
      return { user: result?.user ?? null, error: null };
    } catch (error) {
      return { user: null, error };
    }
  },
  staleTime: 30_000,
  retry: false,
});

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const queryClient = useQueryClient();
  const { data, isLoading, refetch } = useQuery(authQuery);

  const user = data?.user ?? null;
  const authError = data?.error ?? null;
  const isAuthenticated = Boolean(user);
  const isLoadingAuth = isLoading;

  const refresh = useCallback(() => refetch(), [refetch]);

  const logout = useCallback(async () => {
    await logoutUser().catch(() => {});
    queryClient.setQueryData(["auth", "me"], { user: null, error: null });
    window.location.href = "/login";
  }, [queryClient]);

  const navigateToLogin = useCallback(() => {
    const returnTo = encodeURIComponent(window.location.href);
    window.location.href = `/login?returnTo=${returnTo}`;
  }, []);

  return (
    <AuthContext.Provider
      value={{ user, isAuthenticated, isLoadingAuth, authError, refresh, logout, navigateToLogin }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
