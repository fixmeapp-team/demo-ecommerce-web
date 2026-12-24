import { useMemo } from "react";
import { MAX_QUANTITY, MIN_QUANTITY } from "@/shared/components/QuantityField";
import { createStoredText, useStoredText } from "@/shared/storage/stored-text";

export type GuestItem = {
  productId: string;
  quantity: number;
  /**
   * Set just before the item is sent to the customer's cart: the quantity there
   * once it has arrived. Tells whether it did when the answer was lost.
   */
  arrivedQuantity?: number;
};

/** `items` of a cart in the contract. */
export const MAX_CART_LINES = 50;

const storedCart = createStoredText("guest-cart");

function isGuestItem(storedValue: unknown): storedValue is GuestItem {
  if (typeof storedValue !== "object" || storedValue === null) return false;
  const { productId, quantity } = storedValue as Partial<GuestItem>;
  return (
    typeof productId === "string" &&
    Number.isInteger(quantity) &&
    Number(quantity) >= MIN_QUANTITY &&
    Number(quantity) <= MAX_QUANTITY
  );
}

/** Damaged text counts as an empty cart. */
function parseGuestCart(cartText: string | null): GuestItem[] {
  try {
    const storedValue: unknown = JSON.parse(cartText ?? "[]");
    return Array.isArray(storedValue) ? storedValue.filter(isGuestItem) : [];
  } catch {
    return [];
  }
}

export function readGuestCart(): GuestItem[] {
  return parseGuestCart(storedCart.readText());
}

function writeGuestCart(guestItems: GuestItem[]) {
  storedCart.writeText(guestItems.length === 0 ? null : JSON.stringify(guestItems));
}

export function useGuestCart(): GuestItem[] {
  const cartText = useStoredText(storedCart);
  return useMemo(() => parseGuestCart(cartText), [cartText]);
}

/** Adds to the quantity, like the API. Returns the field code of the API when a limit is passed. */
export function addGuestItem(
  productId: string,
  quantity: number,
): "too_many_items" | "out_of_range" | undefined {
  const guestItems = readGuestCart();
  const sameItem = guestItems.find((guestItem) => guestItem.productId === productId);
  if (sameItem === undefined && guestItems.length >= MAX_CART_LINES) return "too_many_items";
  if ((sameItem?.quantity ?? 0) + quantity > MAX_QUANTITY) return "out_of_range";
  writeGuestCart(
    sameItem === undefined
      ? [...guestItems, { productId, quantity }]
      : guestItems.map((guestItem) =>
          guestItem === sameItem ? { productId, quantity: guestItem.quantity + quantity } : guestItem,
        ),
  );
  return undefined;
}

export function changeGuestItem(changedItem: GuestItem) {
  writeGuestCart(
    readGuestCart().map((guestItem) =>
      guestItem.productId === changedItem.productId ? changedItem : guestItem,
    ),
  );
}

export function removeGuestItem(productId: string) {
  writeGuestCart(readGuestCart().filter((guestItem) => guestItem.productId !== productId));
}

export function emptyGuestCart() {
  writeGuestCart([]);
}
