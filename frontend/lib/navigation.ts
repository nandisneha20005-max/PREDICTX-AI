import type { LucideIcon } from "lucide-react";
import {
  Activity,
  BarChart3,
  Bell,
  Cpu,
  FileSpreadsheet,
  History,
  LayoutDashboard,
  Settings,
  Wrench,
} from "lucide-react";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  group: "Operations" | "Diagnostics" | "System";
}

export const NAV_ITEMS: NavItem[] = [
  { label: "Overview", href: "/", icon: LayoutDashboard, group: "Operations" },
  { label: "Machines", href: "/machines", icon: Cpu, group: "Operations" },
  { label: "New Prediction", href: "/predict", icon: Activity, group: "Operations" },
  { label: "Batch Prediction", href: "/batch", icon: FileSpreadsheet, group: "Operations" },
  { label: "Prediction History", href: "/history", icon: History, group: "Diagnostics" },
  { label: "Alerts", href: "/alerts", icon: Bell, group: "Diagnostics" },
  { label: "Maintenance", href: "/maintenance", icon: Wrench, group: "Diagnostics" },
  { label: "Analytics", href: "/analytics", icon: BarChart3, group: "System" },
  { label: "Settings", href: "/settings", icon: Settings, group: "System" },
];

export const NAV_GROUPS: Array<NavItem["group"]> = [
  "Operations",
  "Diagnostics",
  "System",
];

export function getPageTitle(pathname: string): string {
  const exact = NAV_ITEMS.find((item) => item.href === pathname);
  if (exact) return exact.label;
  const prefix = NAV_ITEMS.find(
    (item) => item.href !== "/" && pathname.startsWith(item.href),
  );
  return prefix ? prefix.label : "PREDICTX AI";
}
