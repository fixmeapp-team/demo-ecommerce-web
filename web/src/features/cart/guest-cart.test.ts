import { setCurrentMarket } from "@/shared/market/current-market";
import { WORLD_MARKET } from "@/shared/testing/sample-shop";
import { addGuestItem, changeGuestItem, readGuestCart, removeGuestItem } from "./guest-cart";

const STORAGE_KEY = "demo-shop.guest-cart.intl";

beforeEach(() => setCurrentMarket(WORLD_MARKET));

it("adds, changes and removes products", () => {
  addGuestItem("a", 1);
  addGuestItem("b", 2);
  addGuestItem("a", 3);
  expect(readGuestCart()).toEqual([
    { productId: "a", quantity: 4 },
    { productId: "b", quantity: 2 },
  ]);
  changeGuestItem({ productId: "a", quantity: 9 });
  removeGuestItem("b");
  expect(readGuestCart()).toEqual([{ productId: "a", quantity: 9 }]);
  removeGuestItem("a");
  expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
});

it("keeps one cart for each market, and the one from before there were markets for Vietnam", () => {
  localStorage.setItem("demo-shop.guest-cart", '[{"productId":"old","quantity":2}]');
  addGuestItem("a", 1);
  expect(readGuestCart()).toEqual([{ productId: "a", quantity: 1 }]);
  expect(readGuestCart("vn")).toEqual([{ productId: "old", quantity: 2 }]);
});

it("keeps to 99 of a product and 50 products", () => {
  expect(addGuestItem("a", 99)).toBeUndefined();
  expect(addGuestItem("a", 1)).toBe("out_of_range");
  for (let productNumber = 2; productNumber <= 50; productNumber += 1) addGuestItem(`p${productNumber}`, 1);
  expect(addGuestItem("one-more", 1)).toBe("too_many_items");
  expect(addGuestItem("p2", 1)).toBeUndefined();
  expect(readGuestCart()).toHaveLength(50);
});

it.each(["{", "null", "5", '{"a":1}', '[1,null,{"productId":"a"},{"productId":"a","quantity":0}]'])(
  "takes the damaged text %s for an empty cart",
  (damagedText) => {
    localStorage.setItem(STORAGE_KEY, damagedText);
    expect(readGuestCart()).toEqual([]);
  },
);
