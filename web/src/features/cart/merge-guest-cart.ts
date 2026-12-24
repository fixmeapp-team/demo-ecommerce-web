import { readAnswer, shopApi } from "@/shared/api/api-client";
import { ApiProblem } from "@/shared/api/api-problem";
import type { Cart } from "@/shared/api/contract-models";
import { changeGuestItem, readGuestCart, removeGuestItem } from "./guest-cart";
import { sendCartItem } from "./customer-cart";

export type MergeResult = {
  /** The customer's cart after the merge, `undefined` when there was nothing to do. */
  mergedCart: Cart | undefined;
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

async function moveGuestItems(): Promise<MergeResult> {
  const mergeResult: MergeResult = { mergedCart: undefined, refusedIds: [], isInterrupted: false };
  if (readGuestCart().length === 0) return mergeResult;
  try {
    let customerCart = await readAnswer(shopApi.GET("/v1/me/cart"));
    for (let guestItem = readGuestCart()[0]; guestItem !== undefined; guestItem = readGuestCart()[0]) {
      const { productId, quantity, arrivedQuantity } = guestItem;
      const currentQuantity = countProduct(customerCart, productId);
      const hasArrived = arrivedQuantity !== undefined && currentQuantity >= arrivedQuantity;
      if (!hasArrived) {
        changeGuestItem({ productId, quantity, arrivedQuantity: currentQuantity + quantity });
        try {
          customerCart = await sendCartItem(productId, quantity);
        } catch (thrownError) {
          if (!(thrownError instanceof ApiProblem) || thrownError.statusCode !== 422) throw thrownError;
          mergeResult.refusedIds.push(productId);
        }
      }
      removeGuestItem(productId);
      mergeResult.mergedCart = customerCart;
    }
  } catch {
    mergeResult.isInterrupted = true;
  }
  return mergeResult;
}

/** Moves the guest's cart into the cart of the customer who signed in. Safe to call again and again. */
export function mergeGuestCart(): Promise<MergeResult> {
  return runAlone(moveGuestItems);
}
