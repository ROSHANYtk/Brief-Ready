import { createFileRoute } from "@tanstack/react-router";
import { DashboardPage } from "./dashboard";

export const Route = createFileRoute("/_authed/")({
  head: () => ({
    meta: [
      { title: "BriefReady — Dashboard" },
      {
        name: "description",
        content:
          "Every client brief in your workspace with its status, verified requirements, and current risk score.",
      },
    ],
  }),
  component: DashboardPage,
});
