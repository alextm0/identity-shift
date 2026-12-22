import {
  BookOpen,
  Bot,
  CalendarDays,
  CalendarRange,
  House,
  PenLine,
  Settings,
  Sparkles,
  Target,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  icon: LucideIcon;
  label: string;
  href: string;
  /** Other places that belong to this one. */
  covers?: string[];
}

const today: NavItem = { icon: House, label: "Today", href: "/dashboard" };
const log: NavItem = { icon: PenLine, label: "Log", href: "/dashboard/daily" };
const week: NavItem = { icon: CalendarDays, label: "Week", href: "/dashboard/weekly" };
const month: NavItem = { icon: CalendarRange, label: "Month", href: "/dashboard/monthly" };
const experiment: NavItem = { icon: Target, label: "Experiment", href: "/dashboard/sprint" };
const year: NavItem = {
  icon: Sparkles,
  label: "Year",
  href: "/dashboard/year",
  covers: ["/dashboard/planning", "/review"],
};
const exportAi: NavItem = { icon: Bot, label: "Export for AI", href: "/dashboard/export" };
const manifesto: NavItem = { icon: BookOpen, label: "Manifesto", href: "/docs" };
const settings: NavItem = { icon: Settings, label: "Settings", href: "/account/settings" };

export const mainItems = [today, log, week, month, experiment, year];
export const quietItems = [exportAi, manifesto, settings];
export const phoneTabs = [today, log, week, year];
export const phoneMenuItems = [month, experiment, exportAi, manifesto, settings];
