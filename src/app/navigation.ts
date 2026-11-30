import {
  BarChart3,
  BookOpen,
  CalendarCheck,
  ClipboardList,
  Clock,
  Home,
  LayoutGrid,
  MoreHorizontal,
  Settings,
  Upload,
  Users,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  /** true = הקישור פעיל רק בהתאמה מדויקת לכתובת */
  end?: boolean;
}

/** חמשת הפריטים שבניווט התחתון בטלפון. "עוד" פותח את שאר המסכים. */
export const PRIMARY_NAV: readonly NavItem[] = [
  { to: "/", label: "בית", icon: Home, end: true },
  { to: "/attendance", label: "נוכחות", icon: CalendarCheck },
  { to: "/people", label: "אנשים", icon: Users },
  { to: "/history", label: "היסטוריה", icon: Clock },
  { to: "/more", label: "עוד", icon: MoreHorizontal },
];

/** שאר המסכים: בסרגל הצד במחשב, ובמסך "עוד" בטלפון. */
export const SECONDARY_NAV: readonly NavItem[] = [
  { to: "/groups", label: "קבוצות", icon: LayoutGrid },
  { to: "/analytics", label: "ניתוח ודוחות", icon: BarChart3 },
  { to: "/lists", label: "רשימות מעקב", icon: ClipboardList },
  { to: "/import", label: "ייבוא אקסל", icon: Upload },
  { to: "/settings", label: "הגדרות", icon: Settings },
  { to: "/guide", label: "מדריך שימוש", icon: BookOpen },
];

/** סרגל הצד במחשב מציג את הכול חוץ מ"עוד", שאין לו משמעות שם. */
export const DESKTOP_NAV: readonly NavItem[] = [
  ...PRIMARY_NAV.filter((item) => item.to !== "/more"),
  ...SECONDARY_NAV,
];
