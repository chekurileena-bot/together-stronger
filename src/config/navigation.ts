import type { PastelColorKey } from "@/config/theme";

export type NavIconKey =
  | "layout-dashboard"
  | "calendar"
  | "check-square"
  | "graduation-cap"
  | "target"
  | "flame"
  | "bar-chart-3"
  | "book-open"
  | "sparkles"
  | "heart-handshake"
  | "notebook-pen"
  | "library"
  | "timer"
  | "sticky-note"
  | "footprints"
  | "smartphone"
  | "utensils"
  | "wallet"
  | "camera"
  | "book-heart"
  | "sun"
  | "trophy"
  | "file-bar-chart"
  | "settings";

export interface NavItem {
  title: string;
  href: string;
  icon: NavIconKey;
  accent: PastelColorKey;
  description: string;
  storeName?: string;
}

export interface NavSection {
  label: string;
  items: NavItem[];
}

export const SIDEBAR_SECTIONS: NavSection[] = [
  {
    label: "HOME",
    items: [
      {
        title: "Dashboard",
        href: "/",
        icon: "layout-dashboard",
        accent: "lavender",
        description: "Shared daily overview, habits, tasks, faith, and progress.",
      },
      {
        title: "Calendar",
        href: "/calendar",
        icon: "calendar",
        accent: "blue",
        description: "Shared schedule, dates, and upcoming planner events.",
        storeName: "calendarEvents",
      },
    ],
  },
  {
    label: "DAILY PLANNER",
    items: [
      {
        title: "To-do List",
        href: "/tasks",
        icon: "check-square",
        accent: "pink",
        description: "Shared and personal daily action items.",
        storeName: "tasks",
      },
      {
        title: "Assignments",
        href: "/assignments",
        icon: "graduation-cap",
        accent: "blue",
        description: "Academic coursework, deadlines, and submission status.",
        storeName: "assignments",
      },
      {
        title: "Monthly Goals",
        href: "/goals",
        icon: "target",
        accent: "mint",
        description: "Monthly targets and shared progress milestones.",
        storeName: "goals",
      },
      {
        title: "Habit Tracker",
        href: "/habits",
        icon: "flame",
        accent: "peach",
        description: "Daily and weekly habits with streak tracking.",
        storeName: "habits",
      },
      {
        title: "Analytics",
        href: "/analytics",
        icon: "bar-chart-3",
        accent: "lavender",
        description: "Habit completion trends and weekly partner breakdowns.",
        storeName: "habitLogs",
      },
    ],
  },
  {
    label: "FAITH",
    items: [
      {
        title: "Bible Reading",
        href: "/bible",
        icon: "book-open",
        accent: "cream",
        description: "Daily Bible reading logs and chapters.",
        storeName: "bibleReadings",
      },
      {
        title: "Bible Promise",
        href: "/bible-promise",
        icon: "sparkles",
        accent: "pink",
        description: "Saved verses and daily scripture reflections.",
        storeName: "savedVerses",
      },
      {
        title: "Prayer Requests",
        href: "/prayers",
        icon: "heart-handshake",
        accent: "lavender",
        description: "Shared prayer requests and answered prayer updates.",
        storeName: "prayerRequests",
      },
      {
        title: "Bible Notes",
        href: "/bible-notes",
        icon: "notebook-pen",
        accent: "mint",
        description: "Study notes, passages, and verse takeaways.",
        storeName: "bibleNotes",
      },
    ],
  },
  {
    label: "PRODUCTIVITY",
    items: [
      {
        title: "Study Room",
        href: "/study-room",
        icon: "library",
        accent: "blue",
        description: "Dedicated study logs and subject focus tracking.",
        storeName: "focusSessions",
      },
      {
        title: "Focus Timer",
        href: "/focus-timer",
        icon: "timer",
        accent: "peach",
        description: "Study and Bible reading timer sessions.",
        storeName: "focusSessions",
      },
      {
        title: "Notes",
        href: "/notes",
        icon: "sticky-note",
        accent: "cream",
        description: "Quick study and planner notes.",
        storeName: "bibleNotes",
      },
    ],
  },
  {
    label: "WELLNESS",
    items: [
      {
        title: "Wellness & Health",
        href: "/wellness",
        icon: "footprints",
        accent: "mint",
        description: "Daily steps, water intake, sleep duration, weight, and wellness graphs.",
        storeName: "stepLogs",
      },
      {
        title: "Screen Time",
        href: "/screen-time",
        icon: "smartphone",
        accent: "lavender",
        description: "Daily screen-time awareness logs.",
        storeName: "screenTimeLogs",
      },
      {
        title: "Meal Tracker",
        href: "/meals",
        icon: "utensils",
        accent: "peach",
        description: "Daily meals and compressed meal photos.",
        storeName: "meals",
      },
    ],
  },
  {
    label: "PERSONAL",
    items: [
      {
        title: "Earnings",
        href: "/earnings",
        icon: "wallet",
        accent: "mint",
        description: "Earnings, expenses, and savings tracking.",
        storeName: "earnings",
      },
      {
        title: "Memories",
        href: "/memories",
        icon: "camera",
        accent: "pink",
        description: "Daily shared photo memories and captions.",
        storeName: "memories",
      },
      {
        title: "Journal",
        href: "/journal",
        icon: "book-heart",
        accent: "lavender",
        description: "Personal and shared journal entries with attachments.",
        storeName: "journalEntries",
      },
      {
        title: "Gratitude",
        href: "/gratitude",
        icon: "sun",
        accent: "peach",
        description: "Daily gratitude lists and uplifting quotes.",
        storeName: "gratitudeEntries",
      },
    ],
  },
  {
    label: "MORE",
    items: [
      {
        title: "Achievements",
        href: "/achievements",
        icon: "trophy",
        accent: "peach",
        description: "Milestones and consistency badges.",
        storeName: "achievements",
      },
      {
        title: "Monthly Reports",
        href: "/reports",
        icon: "file-bar-chart",
        accent: "blue",
        description: "Monthly progress summaries across planner domains.",
        storeName: "goals",
      },
      {
        title: "Settings",
        href: "/settings",
        icon: "settings",
        accent: "cream",
        description: "Storage usage, JSON backups, restore, and profile setup.",
      },
    ],
  },
];

export const MOBILE_PRIMARY_NAV: NavItem[] = [
  SIDEBAR_SECTIONS[0].items[0], // Dashboard
  SIDEBAR_SECTIONS[1].items[0], // To-do List
  SIDEBAR_SECTIONS[1].items[3], // Habit Tracker
  SIDEBAR_SECTIONS[2].items[0], // Bible Reading
];

export function findNavItemByPath(pathname: string): NavItem | undefined {
  for (const section of SIDEBAR_SECTIONS) {
    const match = section.items.find((item) => item.href === pathname);
    if (match) return match;
  }
  return undefined;
}
