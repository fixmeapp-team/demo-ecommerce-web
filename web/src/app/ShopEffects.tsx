import { GuestCartMerge } from "@/features/cart/GuestCartMerge";
import { usePrivateDataCleanup } from "@/shared/api/private-data";

/** What the shop does on every page, beside showing it. */
export function ShopEffects() {
  usePrivateDataCleanup();
  return <GuestCartMerge />;
}
