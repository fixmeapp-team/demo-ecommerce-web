import { StatusBadge } from "@/shared/components/StatusBadge";
import { useLanguage } from "@/shared/language/use-language";

type UserStatusBadgeProps = { isBlocked: boolean };

export function UserStatusBadge({ isBlocked }: UserStatusBadgeProps) {
  const { texts } = useLanguage();
  return (
    <StatusBadge tone={isBlocked ? "danger" : "brand"}>
      {isBlocked ? texts.adminUser.stateBlocked : texts.adminUser.stateActive}
    </StatusBadge>
  );
}
