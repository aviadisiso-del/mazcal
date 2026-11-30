import { Link } from "react-router";
import { Compass } from "lucide-react";

import { EmptyState, Page } from "@/components/ui/Page";

export function NotFoundPage() {
  return (
    <Page title="הדף לא נמצא">
      <EmptyState
        icon={Compass}
        title="אין כאן כלום"
        description="הכתובת שהגעת אליה לא קיימת באפליקציה."
        action={
          <Link
            to="/"
            className="inline-flex min-h-11 items-center rounded-full bg-accent px-4 text-sm font-medium text-on-accent"
          >
            חזרה לבית
          </Link>
        }
      />
    </Page>
  );
}
