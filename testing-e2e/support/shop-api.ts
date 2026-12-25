import { randomUUID } from "node:crypto";
import type { components } from "../../web/src/shared/api/contract-types.ts";
import { makeAdminHeaders } from "./admin-session.ts";
import { apiAddress } from "./settings.ts";

type ContractSchemas = components["schemas"];
export type AdminProduct = ContractSchemas["AdminProduct"];
export type Category = ContractSchemas["Category"];
export type Order = ContractSchemas["Order"];

type CallOptions = { requestBody?: object; accessToken?: string; extraHeaders?: Record<string, string> };

/** Calls the backend without the browser, to prepare a test or to look behind it. */
export async function callApi(
  httpMethod: string,
  apiPath: string,
  callOptions: CallOptions = {},
): Promise<unknown> {
  const { requestBody, accessToken, extraHeaders } = callOptions;
  const apiAnswer = await fetch(apiAddress + apiPath, {
    method: httpMethod,
    headers: {
      Accept: "application/json",
      ...(requestBody === undefined ? {} : { "Content-Type": "application/json" }),
      ...(accessToken === undefined ? {} : { Authorization: `Bearer ${accessToken}` }),
      ...extraHeaders,
    },
    ...(requestBody === undefined ? {} : { body: JSON.stringify(requestBody) }),
  });
  const answerText = await apiAnswer.text();
  if (!apiAnswer.ok) throw new Error(`${httpMethod} ${apiPath} answers ${apiAnswer.status}: ${answerText}`);
  return answerText === "" ? undefined : (JSON.parse(answerText) as unknown);
}

export const CUSTOMER_PASSWORD = "matkhau-e2e";
export const makeUniqueCode = () => randomUUID().slice(0, 8);
export const makeCustomerEmail = () => `e2e-${makeUniqueCode()}@example.com`;

export type TestCustomer = { accessToken: string; email: string };

/** What a test prepares. Everything is its own, so that tests can run side by side. */
export class ShopApi {
  readonly #adminHeaders = makeAdminHeaders(process.env.E2E_ADMIN_COOKIE ?? "");
  readonly #productIds: string[] = [];

  /** 125.000 ₫ in Vietnam and $19.99 abroad. */
  async createProduct(stockQuantity: number): Promise<AdminProduct> {
    const uniqueCode = makeUniqueCode();
    const { items: categoryItems } = (await callApi("GET", "/v1/categories")) as { items: { id: string }[] };
    const newProduct = (await callApi("POST", "/v1/admin/products", {
      extraHeaders: this.#adminHeaders,
      requestBody: {
        category_id: categoryItems[0]?.id,
        sku: `E2E-${uniqueCode}`,
        stock_quantity: stockQuantity,
        image_url: "https://placehold.co/600x600",
        listings: [
          { market_code: "vn", name: `Hàng thử ${uniqueCode}`, price: 125_000 },
          { market_code: "intl", name: `Test item ${uniqueCode}`, price: 1999 },
        ],
      },
    })) as AdminProduct;
    this.forgetLater(newProduct.id);
    return newProduct;
  }

  /** Deletes the product after the test, so that the demo shop stays as it was. */
  forgetLater(productId: string) {
    this.#productIds.push(productId);
  }

  async cleanUp() {
    for (const productId of this.#productIds) {
      await callApi("DELETE", `/v1/admin/products/${productId}`, { extraHeaders: this.#adminHeaders });
    }
  }

  async readStock(productId: string): Promise<number> {
    const { stock_quantity: stockQuantity } = (await callApi("GET", `/v1/admin/products/${productId}`, {
      extraHeaders: this.#adminHeaders,
    })) as AdminProduct;
    return stockQuantity;
  }

  async createCustomer(): Promise<TestCustomer> {
    const email = makeCustomerEmail();
    const { access_token: accessToken } = (await callApi("POST", "/v1/auth/register", {
      requestBody: { email, password: CUSTOMER_PASSWORD, first_name: "An", last_name: "Nguyen" },
    })) as { access_token: string };
    return { accessToken, email };
  }

  async fillCart({ accessToken }: TestCustomer, productId: string, quantity = 1, marketCode = "vn") {
    await callApi("POST", "/v1/me/cart/items", {
      accessToken,
      extraHeaders: { "X-Market": marketCode },
      requestBody: { product_id: productId, quantity },
    });
  }

  async placeOrder(testCustomer: TestCustomer, productId: string, quantity = 1): Promise<Order> {
    await this.fillCart(testCustomer, productId, quantity);
    return (await callApi("POST", "/v1/me/orders", {
      accessToken: testCustomer.accessToken,
      extraHeaders: { "Idempotency-Key": randomUUID() },
      requestBody: {
        shipping_address: {
          recipient_name: "An Nguyen",
          phone: "+84901234567",
          address_line_1: "12 Ly Tu Trong",
          city: "Hue",
          country_code: "VN",
        },
      },
    })) as Order;
  }

  async placePaidOrder(testCustomer: TestCustomer, productId: string, quantity = 1): Promise<Order> {
    const { id: orderId } = await this.placeOrder(testCustomer, productId, quantity);
    return (await callApi("POST", `/v1/me/orders/${orderId}/pay`, {
      accessToken: testCustomer.accessToken,
      requestBody: { payment_method: "fake_card" },
    })) as Order;
  }

  async listOrders({ accessToken }: TestCustomer): Promise<Order[]> {
    const { items: orderItems } = (await callApi("GET", "/v1/me/orders", { accessToken })) as {
      items: Order[];
    };
    return orderItems;
  }
}
