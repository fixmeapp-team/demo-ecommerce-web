import { HttpResponse } from "msw";
import { accessToken } from "@/shared/api/access-token";
import { answerRequest, makeProblem } from "@/shared/testing/fake-api";
import { playCustomerCart } from "@/shared/testing/fake-cart";
import { makeCartItem } from "@/shared/testing/sample-shop";
import { addGuestItem, readGuestCart } from "./guest-cart";
import { mergeGuestCart as mergeCart } from "./merge-guest-cart";

const ITEMS_PATH = "/v1/me/cart/items";
const readProductId = async (apiRequest: Request) =>
  ((await apiRequest.json()) as { product_id: string }).product_id;

const keepCart = vi.fn();
const mergeGuestCart = () => mergeCart(keepCart);

beforeEach(() => {
  keepCart.mockReset();
  accessToken.writeText("1|session");
  addGuestItem("a", 1);
  addGuestItem("b", 2);
});

describe("mergeGuestCart", () => {
  it("adds the guest's products to the customer's", async () => {
    const customerCart = playCustomerCart(makeCartItem({ product_id: "b", quantity: 3 }));
    const { refusedIds, isInterrupted } = await mergeGuestCart();
    expect(customerCart.readQuantityMap()).toEqual({ a: 1, b: 5 });
    expect(keepCart).toHaveBeenLastCalledWith(expect.objectContaining({ item_count: 6 }));
    expect([refusedIds, isInterrupted]).toEqual([[], false]);
    expect(readGuestCart()).toEqual([]);
  });

  it("runs once when two tabs notice the sign-in", async () => {
    const customerCart = playCustomerCart();
    await Promise.all([mergeGuestCart(), mergeGuestCart()]);
    expect(customerCart.readQuantityMap()).toEqual({ a: 1, b: 2 });
  });

  it("keeps what did not arrive, and does not repeat the rest", async () => {
    const customerCart = playCustomerCart();
    let isConnected = false;
    answerRequest("post", ITEMS_PATH, async ({ request: apiRequest }) => {
      if (!isConnected && (await readProductId(apiRequest.clone() as Request)) === "b")
        return HttpResponse.error();
      return undefined; // Falls through to the cart above.
    });
    expect((await mergeGuestCart()).isInterrupted).toBe(true);
    expect(readGuestCart().map((guestItem) => guestItem.productId)).toEqual(["b"]);
    isConnected = true;
    expect((await mergeGuestCart()).isInterrupted).toBe(false);
    expect(customerCart.readQuantityMap()).toEqual({ a: 1, b: 2 });
    expect(readGuestCart()).toEqual([]);
  });

  it("does not add twice when only the answer was lost", async () => {
    // The product arrived in the cart, but the connection broke before the answer.
    playCustomerCart(makeCartItem({ product_id: "a", quantity: 4 }));
    answerRequest("post", ITEMS_PATH, () => HttpResponse.error());
    await mergeGuestCart();
    const customerCart = playCustomerCart(makeCartItem({ product_id: "a", quantity: 5 }));
    await mergeGuestCart();
    expect(customerCart.readQuantityMap()).toEqual({ a: 5, b: 2 });
  });

  it("goes on after a product that the API refuses, and names it", async () => {
    const customerCart = playCustomerCart();
    answerRequest("post", ITEMS_PATH, async ({ request: apiRequest }) =>
      (await readProductId(apiRequest.clone() as Request)) === "a"
        ? makeProblem(422, "validation_failed", { fieldCodes: { product_id: "not_found" } })
        : undefined,
    );
    expect((await mergeGuestCart()).refusedIds).toEqual(["a"]);
    expect(customerCart.readQuantityMap()).toEqual({ b: 2 });
    expect(readGuestCart()).toEqual([]);
  });
});
