import { useEffect } from "react";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";

// Detect if we're on Mac
const isMac = typeof navigator !== "undefined" && navigator.platform.toUpperCase().indexOf("MAC") >= 0;

export function useKeyboardShortcuts() {
  const navigate = useNavigate();

  useEffect(() => {
    function handleKeyDown(event) {
      // Check if Cmd (Mac) or Ctrl (Windows/Linux) is pressed
      const modifierKey = isMac ? event.metaKey : event.ctrlKey;

      // Ignore if user is typing in an input, textarea, or contenteditable
      const target = event.target;
      const isEditing =
        target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.isContentEditable ||
        target.closest("[contenteditable]");

      // Cmd/Ctrl+K → Command palette (placeholder for now)
      if (modifierKey && event.key === "k") {
        event.preventDefault();
        toast.info("Command palette coming soon! ⌘K");
        return;
      }

      // Skip other shortcuts if user is typing
      if (isEditing) return;

      // N → New brief (navigate to dashboard with action param)
      if (event.key === "n" || event.key === "N") {
        event.preventDefault();
        navigate({ to: "/dashboard", search: { action: "new" } });
        return;
      }

      // D → Dashboard
      if (event.key === "d" || event.key === "D") {
        event.preventDefault();
        navigate({ to: "/dashboard" });
        return;
      }

      // Q → Questions library
      if (event.key === "q" || event.key === "Q") {
        event.preventDefault();
        navigate({ to: "/questions" });
        return;
      }

      // Esc → Close modals/drawers (emit custom event)
      if (event.key === "Escape") {
        const escapeEvent = new CustomEvent("keyboard:escape");
        window.dispatchEvent(escapeEvent);
        return;
      }

      // / → Focus search input (if exists on page)
      if (event.key === "/") {
        event.preventDefault();
        const searchInput = document.querySelector('input[type="search"], input[placeholder*="Search" i]');
        if (searchInput) {
          searchInput.focus();
        }
        return;
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [navigate]);
}
