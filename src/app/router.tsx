import { createBrowserRouter } from "react-router";

import { ProtectedLayout } from "@/app/ProtectedLayout";
import { SignInPage } from "@/features/auth/SignInPage";
import { AnalyticsPage } from "@/features/analytics/AnalyticsPage";
import { AttendancePage } from "@/features/attendance/AttendancePage";
import { GroupsPage } from "@/features/groups/GroupsPage";
import { GuidePage } from "@/features/guide/GuidePage";
import { HistoryPage } from "@/features/history/HistoryPage";
import { HomePage } from "@/features/home/HomePage";
import { ImportPage } from "@/features/import/ImportPage";
import { ListsPage } from "@/features/lists/ListsPage";
import { MorePage } from "@/features/more/MorePage";
import { NotFoundPage } from "@/features/notFound/NotFoundPage";
import { PeoplePage } from "@/features/people/PeoplePage";
import { SettingsPage } from "@/features/settings/SettingsPage";

export const router = createBrowserRouter([
  { path: "/sign-in", Component: SignInPage },
  {
    path: "/",
    Component: ProtectedLayout,
    children: [
      { index: true, Component: HomePage },
      { path: "attendance", Component: AttendancePage },
      { path: "attendance/:groupKey", Component: AttendancePage },
      { path: "people", Component: PeoplePage },
      { path: "groups", Component: GroupsPage },
      { path: "history", Component: HistoryPage },
      { path: "history/:groupKey", Component: HistoryPage },
      { path: "analytics", Component: AnalyticsPage },
      { path: "analytics/person/:personId", Component: AnalyticsPage },
      { path: "lists", Component: ListsPage },
      { path: "import", Component: ImportPage },
      { path: "settings", Component: SettingsPage },
      { path: "guide", Component: GuidePage },
      { path: "more", Component: MorePage },
      { path: "*", Component: NotFoundPage },
    ],
  },
]);
