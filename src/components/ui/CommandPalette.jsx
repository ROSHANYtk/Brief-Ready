import { useEffect, useState, useCallback } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Command, CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { FileText, LayoutDashboard, Settings, Users, HelpCircle, Plus, Search } from "lucide-react";

export function CommandPalette({ open, setOpen }) {
  const navigate = useNavigate();

  const commands = [
    {
      group: "Navigation",
      items: [
        { label: "Dashboard", icon: LayoutDashboard, action: () => navigate({ to: "/dashboard" }), keywords: ["home", "overview"] },
        { label: "New Brief", icon: Plus, action: () => navigate({ to: "/" }), keywords: ["create", "add"] },
        { label: "Clients", icon: Users, action: () => navigate({ to: "/clients" }), keywords: ["customer", "client"] },
        { label: "Settings", icon: Settings, action: () => navigate({ to: "/settings" }), keywords: ["preferences", "config"] },
        { label: "Guide", icon: HelpCircle, action: () => navigate({ to: "/guide" }), keywords: ["help", "tutorial", "docs"] },
      ],
    },
    {
      group: "Actions",
      items: [
        { label: "Search briefs...", icon: Search, action: () => {}, keywords: ["find", "search", "filter"] },
      ],
    },
  ];

  const runCommand = useCallback((command) => {
    setOpen(false);
    command.action();
  }, [setOpen]);

  return (
    <CommandDialog open={open} onOpenChange={setOpen}>
      <CommandInput placeholder="Type a command or search..." />
      <CommandList>
        <CommandEmpty>No results found.</CommandEmpty>
        {commands.map((group) => (
          <CommandGroup key={group.group} heading={group.group}>
            {group.items.map((item) => {
              const Icon = item.icon;
              return (
                <CommandItem
                  key={item.label}
                  keywords={item.keywords}
                  onSelect={() => runCommand(item)}
                >
                  <Icon className="mr-2 h-4 w-4" />
                  <span>{item.label}</span>
                </CommandItem>
              );
            })}
          </CommandGroup>
        ))}
      </CommandList>
    </CommandDialog>
  );
}
