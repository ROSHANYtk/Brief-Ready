import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/register")({
  ssr: false,
  beforeLoad: () => {
    throw redirect({ to: "/" });
  },
});
