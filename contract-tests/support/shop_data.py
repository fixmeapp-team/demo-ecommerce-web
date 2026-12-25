"""Creates what a test needs through the API, so tests can run in any order."""

import json
import uuid
from typing import Any
from urllib.parse import unquote

from support.api_client import ADMIN_COOKIE_NAME, ApiClient
from support.shop_contract import CONTRACTS_FOLDER, ShopContract
from support.time_codes import make_time_code, wait_for_next_code

UNKNOWN_ID = "01938b6e-7c1a-7d2e-9f00-5a1b2c3d4e5f"
CUSTOMER_PASSWORD = "contract-test-password"
ORDER_BODY = {
    "shipping_address": {
        "recipient_name": "Nguyễn Văn An",
        "phone": "+84901234567",
        "address_line_1": "12 Lý Tự Trọng",
        "city": "Hồ Chí Minh",
        "country_code": "VN",
    }
}
WORLD_ORDER_BODY = {
    "shipping_address": {
        "recipient_name": "Ann Smith",
        "phone": "+18015550123",
        "address_line_1": "1 Center Street",
        "city": "Provo",
        "region": "UT",
        "postal_code": "84601",
        "country_code": "US",
    }
}


def make_unique_text(prefix: str) -> str:
    return f"{prefix}-{uuid.uuid4().hex[:12]}"


def read_demo_account(role: str) -> dict[str, Any]:
    demo_shop = json.loads((CONTRACTS_FOLDER / "fixtures" / "demo-shop.json").read_text(encoding="utf-8"))
    return next(account for account in demo_shop["accounts"] if role in account["roles"])


def enter_password(shop_contract: ShopContract, login: str, password: str) -> ApiClient:
    """The first step of signing in to the admin area. The session opens nothing yet."""
    response = ApiClient(shop_contract).send_request("adminStartSession", body={"login": login, "password": password})
    assert response.status_code == 201, f"adminStartSession answered {response.status_code}: {response.text[:500]}"
    return ApiClient(shop_contract, user=response.json()["user"], session_cookie=unquote(response.cookies[ADMIN_COOKIE_NAME]))


def start_demo_admin_session(shop_contract: ShopContract) -> ApiClient:
    """Signs the demo admin in, as the admin app does. A code that another sign-in has just used makes it wait for the next one."""
    admin_account = read_demo_account("admin")
    admin_client = enter_password(shop_contract, admin_account["email"], admin_account["password"])
    for _ in range(4):
        response = admin_client.send_request("adminVerifyTwoFactorCode", body={"code": make_time_code(admin_account["two_factor_secret"])})
        if response.status_code != 422:
            break
        wait_for_next_code()
    assert response.status_code == 200, f"adminVerifyTwoFactorCode answered {response.status_code}: {response.text[:500]}"
    return admin_client


class ShopData:
    def __init__(self, shop_contract: ShopContract, admin_client: ApiClient) -> None:
        self.shop_contract = shop_contract
        self.admin_client = admin_client
        self.product_ids: list[str] = []
        self.category_ids: list[str] = []

    def register_customer(self) -> ApiClient:
        auth_token = ApiClient(self.shop_contract).call_operation(
            "register",
            expect=201,
            body={
                "username": make_unique_text("contract"),
                "first_name": "Test",
                "last_name": "Contract",
                "email": f"{make_unique_text('contract')}@example.com",
                "password": CUSTOMER_PASSWORD,
            },
        )
        return ApiClient(self.shop_contract, auth_token["access_token"], auth_token["user"])

    def register_admin(self) -> ApiClient:
        """A new admin who has not signed in to the admin area yet, with a shop token."""
        admin_client = self.register_customer()
        self.set_roles(admin_client.user["id"], ["customer", "admin"])
        return admin_client

    def start_new_admin_session(self) -> ApiClient:
        """A new admin, signed in to the admin area."""
        session_client = enter_password(self.shop_contract, self.register_admin().user["email"], CUSTOMER_PASSWORD)
        secret_text = self.start_second_step(session_client)
        session_client.call_operation("adminConfirmTwoFactorSetup", body={"code": make_time_code(secret_text)})
        return session_client

    def create_setup_code(self, user_id: str) -> str:
        self.confirm_password()
        return self.admin_client.call_operation("adminCreateSetupCode", {"user_id": user_id}, expect=201)["setup_code"]

    def start_second_step(self, session_client: ApiClient) -> str:
        """Starts the setup of a new admin. Returns the secret for the authenticator app."""
        setup_body = {"setup_code": self.create_setup_code(session_client.user["id"])}
        return session_client.call_operation("adminStartTwoFactorSetup", body=setup_body)["secret"]

    def confirm_password(self) -> None:
        """Changing who gets in needs a password of the last minutes, and a test run takes longer."""
        self.admin_client.call_operation("adminConfirmPassword", expect=204, body={"password": read_demo_account("admin")["password"]})

    def set_roles(self, user_id: str, role_codes: list[str]) -> dict[str, Any]:
        self.confirm_password()
        return self.admin_client.call_operation("adminSetUserRoles", {"user_id": user_id}, body={"roles": role_codes})

    def block_user(self, user_id: str) -> dict[str, Any]:
        self.confirm_password()
        return self.admin_client.call_operation("adminBlockUser", {"user_id": user_id}, body={"reason": "Contract test"})

    def remove_admin_role(self, user_id: str) -> None:
        self.set_roles(user_id, ["customer"])

    def create_category(self, **overrides: Any) -> dict[str, Any]:
        category = self.admin_client.call_operation(
            "adminCreateCategory",
            expect=201,
            body={"slug": make_unique_text("contract"), "name": {"vi": "Danh mục thử", "en": "Test category"}, **overrides},
        )
        self.category_ids.append(category["id"])
        return category

    def create_product(self, *, price: int = 100_000, is_active: bool = True, **overrides: Any) -> dict[str, Any]:
        """On sale in Vietnam, at this price. Other markets with `listings` or save_listing()."""
        product = self.admin_client.call_operation(
            "adminCreateProduct",
            expect=201,
            body={
                "category_id": overrides.get("category_id") or self.create_category()["id"],
                "sku": make_unique_text("CT"),
                "stock_quantity": 10,
                "listings": [{"market_code": "vn", "name": "Sản phẩm thử", "price": price, "is_active": is_active}],
                **overrides,
            },
        )
        self.product_ids.append(product["id"])
        return product

    def save_listing(self, product: dict[str, Any], market_code: str = "vn", **fields: Any) -> dict[str, Any]:
        listing_body = {"name": "Sản phẩm thử", "price": 100_000, **fields}
        return self.admin_client.call_operation("adminSaveListing", {"product_id": product["id"], "market_code": market_code}, body=listing_body)

    def create_world_product(self, **overrides: Any) -> dict[str, Any]:
        """On sale in Vietnam for 490.000 ₫, and elsewhere for $19.99."""
        product = self.create_product(price=490_000, **overrides)
        self.save_listing(product, "intl", name="Speaker", price=1999, currency="USD")
        return product

    def place_world_order(self, customer_client: ApiClient, product: dict[str, Any]) -> dict[str, Any]:
        market_header = {"X-Market": "intl"}
        customer_client.call_operation("addMyCartItem", body={"product_id": product["id"]}, headers=market_header)
        return customer_client.call_operation(
            "placeOrder", expect=201, body=WORLD_ORDER_BODY, headers={**market_header, "Idempotency-Key": str(uuid.uuid4())}
        )

    def set_default_market(self, market_code: str, client: ApiClient | None = None) -> dict[str, Any]:
        """Other tests leave names in one language only, so the missing ones are written first."""
        language = {"vn": "vi", "intl": "en"}[market_code]
        while items := self.admin_client.call_operation("adminListCategories", query={"filter[missing_language]": language, "limit": 100})["items"]:
            for item in items:
                self.admin_client.call_operation("adminUpdateCategory", {"category_id": item["id"]}, body={"name": {language: f"Name in {language}"}})
        return (client or self.admin_client).call_operation("adminUpdateMarket", {"market_code": market_code}, body={"is_default": True})

    def reset_markets(self) -> None:
        """Both markets as the migrations made them."""
        self.set_default_market("vn")
        for position, (market_code, name) in enumerate([("vn", "Việt Nam"), ("intl", "International")], start=1):
            body = {"name": name, "position": position, "is_active": True}
            self.admin_client.call_operation("adminUpdateMarket", {"market_code": market_code}, body=body)

    def read_stock(self, product: dict[str, Any]) -> int:
        return self.admin_client.call_operation("adminGetProduct", {"product_id": product["id"]})["stock_quantity"]

    def place_order(self, customer_client: ApiClient, product: dict[str, Any], quantity: int = 1) -> dict[str, Any]:
        customer_client.call_operation("addMyCartItem", body={"product_id": product["id"], "quantity": quantity})
        return customer_client.call_operation("placeOrder", expect=201, body=ORDER_BODY, headers={"Idempotency-Key": str(uuid.uuid4())})

    def move_order(self, customer_client: ApiClient, order: dict[str, Any], target_status: str) -> None:
        """Takes a new order to a status, through the real steps."""
        order_path = {"order_id": order["id"]}
        if target_status == "canceled":
            customer_client.call_operation("cancelMyOrder", order_path)
        if target_status in ("paid", "shipped", "delivered"):
            customer_client.call_operation("payMyOrder", order_path, body={"payment_method": "fake_card"})
        if target_status in ("shipped", "delivered"):
            self.admin_client.call_operation("adminShipOrder", order_path)
        if target_status == "delivered":
            self.admin_client.call_operation("adminDeliverOrder", order_path)

    def delete_created(self) -> None:
        """Takes the test products and categories out of the shop again. Failures do not matter here."""
        for product_id in self.product_ids:
            self.admin_client.send_request("adminDeleteProduct", {"product_id": product_id})
        # Children come after their parents, so delete in reverse.
        for category_id in reversed(self.category_ids):
            self.admin_client.send_request("adminDeleteCategory", {"category_id": category_id})
