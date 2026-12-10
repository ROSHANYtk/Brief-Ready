import { redirect } from "@tanstack/react-router";
import { authQuery } from "@/lib/AuthContext";

// ---- Role constants -------------------------------------------------------

export const ROLES = {
  ADMIN: "admin",
  USER: "user",
};

// ---- Role helpers ---------------------------------------------------------

/**
 * Returns true when the user has the admin role.
 * The SDK User object uses `role` (string). We also accept a custom `admin` or
 * `is_admin` field that some Base44 app configurations add.
 * SiteHeader.jsx and guide.jsx both call isAdmin(user).
 */
export function isAdmin(user) {
  if (!user) return false;
  if (user.role === ROLES.ADMIN) return true;
  if (user.admin === true) return true;
  if (user.is_admin === true) return true;
  return false;
}

// ---- beforeLoad helper ---------------------------------------------------

/**
 * requireAdmin — TanStack Router beforeLoad function.
 * Reads authQuery from the router context's QueryClient (the same query the
 * auth gate resolves, so no extra network call). Redirects non-admins to
 * /dashboard and unauthenticated visitors to /login.
 *
 * Usage:
 *   export const Route = createFileRoute("/_authed/admin")({
 *     beforeLoad: requireAdmin,
 *     component: AdminPage,
 *   });
 */
export async function requireAdmin({ context, location }) {
  const { user } = await context.queryClient.ensureQueryData(authQuery);
  if (!user) {
    throw redirect({
      to: "/login",
      search: { returnTo: location.href },
      reloadDocument: true,
    });
  }
  if (!isAdmin(user)) {
    throw redirect({ to: "/dashboard" });
  }
  return { user };
}
