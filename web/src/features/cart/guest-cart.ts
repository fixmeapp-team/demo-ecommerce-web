import { useMemo } from "react";
import { MAX_QUANTITY, MIN_QUANTITY } from "@/shared/components/QuantityField";
import { createMarketText } from "@/shared/market/market-text";
import { useStoredText } from "@/shared/storage/stored-text";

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

/** One cart for each market. Without a market, the functions below mean the current one. */
const getStoredCart = createMarketText("guest-cart");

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

export function readGuestCart(marketCode?: string): GuestItem[] {
  return parseGuestCart(getStoredCart(marketCode).readText());
}

function writeGuestCart(guestItems: GuestItem[], marketCode?: string) {
  getStoredCart(marketCode).writeText(guestItems.length === 0 ? null : JSON.stringify(guestItems));
}

export function useGuestCart(): GuestItem[] {
  const cartText = useStoredText(getStoredCart());
  return useMemo(() => parseGuestCart(cartText), [cartText]);
}

/** Adds to the quantity, like the API. Returns the field code of the API when a limit is passed. */
export function addGuestItem(
  productId: string,
  quantity: number,
  marketCode?: string,
): "too_many_items" | "out_of_range" | undefined {
  const guestItems = readGuestCart(marketCode);
  const sameItem = guestItems.find((guestItem) => guestItem.productId === productId);
  if (sameItem === undefined && guestItems.length >= MAX_CART_LINES) return "too_many_items";
  if ((sameItem?.quantity ?? 0) + quantity > MAX_QUANTITY) return "out_of_range";
  writeGuestCart(
    sameItem === undefined
      ? [...guestItems, { productId, quantity }]
      : guestItems.map((guestItem) =>
          guestItem === sameItem ? { productId, quantity: guestItem.quantity + quantity } : guestItem,
        ),
    marketCode,
  );
  return undefined;
}

export function changeGuestItem(changedItem: GuestItem, marketCode?: string) {
  writeGuestCart(
    readGuestCart(marketCode).map((guestItem) =>
      guestItem.productId === changedItem.productId ? changedItem : guestItem,
    ),
    marketCode,
  );
}

export function removeGuestItem(productId: string, marketCode?: string) {
  writeGuestCart(
    readGuestCart(marketCode).filter((guestItem) => guestItem.productId !== productId),
    marketCode,
  );
}

export function emptyGuestCart() {
  writeGuestCart([]);
}
