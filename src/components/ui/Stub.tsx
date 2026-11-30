import { Hammer } from "lucide-react";

import { EmptyState, Page } from "@/components/ui/Page";

/**
 * מסך שהשלד שלו קיים אבל התוכן שלו עוד לא נבנה.
 * כל אחד מהם מוחלף בשלב שלו בתוכנית, ולא נשאר באפליקציה הסופית.
 */
export function Stub({
  title,
  description,
  stage,
}: {
  title: string;
  description: string;
  stage: string;
}) {
  return (
    <Page title={title} description={description}>
      <EmptyState icon={Hammer} title="המסך הזה עוד לא נבנה" description={stage} />
    </Page>
  );
}
