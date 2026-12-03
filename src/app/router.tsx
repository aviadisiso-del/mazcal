import { createBrowserRouter } from "react-router";

import { ProtectedLayout } from "@/app/ProtectedLayout";
import { HomePage } from "@/features/home/HomePage";

/**
 * כל מסך נטען רק כשנכנסים אליו, כדי שהפתיחה הראשונה בטלפון תהיה קלה.
 * מסך הבית נטען מראש, כי הוא תמיד הראשון.
 */
export const router = createBrowserRouter([
  {
    path: "/sign-in",
    lazy: async () => ({ Component: (await import("@/features/auth/SignInPage")).SignInPage }),
  },
  {
    path: "/",
    Component: ProtectedLayout,
    children: [
      { index: true, Component: HomePage },
      {
        path: "attendance",
        lazy: async () => ({
          Component: (await import("@/features/attendance/AttendancePage")).AttendancePage,
        }),
      },
      {
        path: "attendance/:groupKey",
        lazy: async () => ({
          Component: (await import("@/features/attendance/AttendancePage")).AttendancePage,
        }),
      },
      {
        path: "people",
        lazy: async () => ({ Component: (await import("@/features/people/PeoplePage")).PeoplePage }),
      },
      {
        path: "groups",
        lazy: async () => ({ Component: (await import("@/features/groups/GroupsPage")).GroupsPage }),
      },
      {
        path: "history",
        lazy: async () => ({
          Component: (await import("@/features/history/HistoryPage")).HistoryPage,
        }),
      },
      {
        path: "history/:groupKey",
        lazy: async () => ({
          Component: (await import("@/features/history/HistoryPage")).HistoryPage,
        }),
      },
      {
        path: "analytics",
        lazy: async () => ({
          Component: (await import("@/features/analytics/AnalyticsPage")).AnalyticsPage,
        }),
      },
      {
        path: "analytics/:groupKey",
        lazy: async () => ({
          Component: (await import("@/features/analytics/AnalyticsPage")).AnalyticsPage,
        }),
      },
      {
        path: "lists",
        lazy: async () => ({ Component: (await import("@/features/lists/ListsPage")).ListsPage }),
      },
      {
        path: "lists/:groupKey",
        lazy: async () => ({ Component: (await import("@/features/lists/ListsPage")).ListsPage }),
      },
      {
        path: "import",
        lazy: async () => ({ Component: (await import("@/features/import/ImportPage")).ImportPage }),
      },
      {
        path: "settings",
        lazy: async () => ({
          Component: (await import("@/features/settings/SettingsPage")).SettingsPage,
        }),
      },
      {
        path: "merge-people",
        lazy: async () => ({
          Component: (await import("@/features/people/MergePeoplePage")).MergePeoplePage,
        }),
      },
      {
        path: "guide",
        lazy: async () => ({ Component: (await import("@/features/guide/GuidePage")).GuidePage }),
      },
      {
        path: "more",
        lazy: async () => ({ Component: (await import("@/features/more/MorePage")).MorePage }),
      },
      {
        path: "*",
        lazy: async () => ({
          Component: (await import("@/features/notFound/NotFoundPage")).NotFoundPage,
        }),
      },
    ],
  },
]);
