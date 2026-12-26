import {
  BookOpen,
  Bot,
  CalendarCheck2,
  CalendarDays,
  CalendarRange,
  ChartNoAxesColumn,
  FileUp,
  Flag,
  FlaskConical,
  House,
  Rows3,
  Settings,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  icon: LucideIcon;
  label: string;
  href: string;
  /** Other places that belong to this one. */
  covers?: string[];
}

const today: NavItem = { icon: House, label: "Today", href: "/dashboard", covers: ["/dashboard/finish"] };
const days: NavItem = { icon: Rows3, label: "Days", href: "/dashboard/days", covers: ["/dashboard/daily"] };
const week: NavItem = { icon: CalendarDays, label: "Week", href: "/dashboard/weekly" };
const month: NavItem = { icon: CalendarRange, label: "Month", href: "/dashboard/monthly" };
const statistics: NavItem = { icon: ChartNoAxesColumn, label: "Statistics", href: "/dashboard/statistics" };
const experiment: NavItem = { icon: FlaskConical, label: "Experiment", href: "/dashboard/sprint", covers: ["/dashboard/learned", "/dashboard/start"] };
const year: NavItem = {
  icon: Flag,
  label: "Year",
  href: "/dashboard/year",
  covers: ["/dashboard/planning", "/review"],
};
const exportAi: NavItem = { icon: Bot, label: "Export for AI", href: "/dashboard/export" };
const bringIn: NavItem = { icon: FileUp, label: "Import", href: "/dashboard/import" };
const manifesto: NavItem = { icon: BookOpen, label: "Manifesto", href: "/docs" };
/** Import and export are not everyday places, so they are inside Settings. */
const settings: NavItem = { icon: Settings, label: "Settings", href: "/account/settings", covers: ["/account", "/dashboard/import", "/dashboard/export"] };

export const isActive = ({ href, covers = [] }: NavItem, pathname: string) =>
  // Every page is below /dashboard, so Today counts only itself and what it covers
  [href, ...covers].some((place) => pathname === place || (place !== "/dashboard" && pathname.startsWith(`${place}/`)));

/** What you do: the day, the experiment and the year. */
export const coreItems = [today, experiment, year];
/** What you look back on. A phone has one tab for all four, and they switch at the top of the page. */
export const lookBackItems = [days, week, month, statistics];
const lookBack: NavItem = {
  icon: CalendarCheck2,
  label: "Look back",
  href: days.href,
  covers: lookBackItems.flatMap(({ href, covers = [] }) => [href, ...covers]),
};

export const mainItems = [...coreItems, ...lookBackItems];
/** The foot of the sidebar. */
export const sideItems = [manifesto, settings];
/** What search also finds, though it has no place of its own in the sidebar. */
export const quietItems = [bringIn, exportAi, manifesto, settings];
/** A phone reaches the manifesto from Settings too. */
export const phoneTabs = [today, experiment, lookBack, year, { ...settings, covers: [...settings.covers!, "/docs"] }];
