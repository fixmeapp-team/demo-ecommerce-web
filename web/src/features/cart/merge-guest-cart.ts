import { readAnswer, shopApi } from "@/shared/api/api-client";
import { ApiProblem } from "@/shared/api/api-problem";
import type { Cart } from "@/shared/api/contract-models";
import { changeGuestItem, readGuestCart, removeGuestItem } from "./guest-cart";
import { sendCartItem } from "./customer-cart";

export type MergeResult = {
  /** Products that the API refused: no longer sold, out of stock, or over a limit. */
  refusedIds: string[];
  /** The API could not be reached. The rest is still in the guest's cart, for another try. */
  isInterrupted: boolean;
};

const MERGE_LOCK = "demo-shop.cart-merge";
let waitingMerge: Promise<unknown> = Promise.resolve();

/** One at a time, also between tabs: each of them notices that somebody signed in. */
function runAlone<TaskResult>(runTask: () => Promise<TaskResult>): Promise<TaskResult> {
  if ("locks" in navigator) return navigator.locks.request(MERGE_LOCK, runTask) as Promise<TaskResult>;
  const thisMerge = waitingMerge.then(runTask, runTask);
  waitingMerge = thisMerge.catch(() => {});
  return thisMerge;
}

function countProduct(customerCart: Cart, productId: string): number {
  return customerCart.items.find((cartItem) => cartItem.product_id === productId)?.quantity ?? 0;
}

/** Shows the customer's cart as it is now. */
type KeepCart = (customerCart: Cart) => Promise<void> | void;

async function moveGuestItems(marketCode: string, keepCart: KeepCart): Promise<MergeResult> {
  const mergeResult: MergeResult = { refusedIds: [], isInterrupted: false };
  if (readGuestCart(marketCode).length === 0) return mergeResult;
  try {
    let customerCart = await readAnswer(
      shopApi.GET("/v1/me/cart", { params: { header: { "X-Market": marketCode } } }),
    );
    for (
      let guestItem = readGuestCart(marketCode)[0];
      guestItem !== undefined;
      guestItem = readGuestCart(marketCode)[0]
    ) {
      const { productId, quantity, arrivedQuantity } = guestItem;
      const currentQuantity = countProduct(customerCart, productId);
      const hasArrived = arrivedQuantity !== undefined && currentQuantity >= arrivedQuantity;
      if (!hasArrived) {
        changeGuestItem({ productId, quantity, arrivedQuantity: currentQuantity + quantity }, marketCode);
        try {
          customerCart = await sendCartItem(productId, quantity, marketCode);
        } catch (thrownError) {
          if (!(thrownError instanceof ApiProblem) || thrownError.statusCode !== 422) throw thrownError;
          mergeResult.refusedIds.push(productId);
        }
      }
      // Before the item leaves the guest's cart, so that no page sees it in neither of them.
      await keepCart(customerCart);
      removeGuestItem(productId, marketCode);
    }
  } catch {
    mergeResult.isInterrupted = true;
  }
  return mergeResult;
}

/** Moves the guest's cart of a market into the customer's one of the same market. Safe to call again and again. */
export function mergeGuestCart(marketCode: string, keepCart: KeepCart): Promise<MergeResult> {
  return runAlone(() => moveGuestItems(marketCode, keepCart));
}
