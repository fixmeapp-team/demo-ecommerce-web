import { PageHeading } from "@/shared/components/PageHeading";
import { useLanguage } from "@/shared/language/use-language";

export function DashboardPage() {
  const { texts } = useLanguage();
  return <PageHeading title={texts.admin.dashboardTitle} />;
}
