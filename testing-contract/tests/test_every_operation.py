"""Calls every operation of the contract with success. ApiClient checks each answer."""

import uuid

from support.shop_data import CUSTOMER_PASSWORD, ORDER_BODY, ShopData, enter_password, make_unique_text, read_demo_account
from support.time_codes import make_time_code


def test_every_operation_succeeds_as_documented(shop_contract, anonymous_client, admin_client, shop_data: ShopData):
    called_operations = set()

    def call(client, operation_id, *arguments, **options):
        called_operations.add(operation_id)
        return client.call_operation(operation_id, *arguments, **options)

    # System
    call(anonymous_client, "checkLiveness")
    assert call(anonymous_client, "checkReadiness")["status"] == "ok"
    assert [language["code"] for language in call(anonymous_client, "listLanguages")["items"]] == ["vi", "en"]
    assert len(call(anonymous_client, "listMarkets")["items"]) == 2

    # Accounts
    email = f"{make_unique_text('tour')}@example.com"
    username = make_unique_text("tour")
    sign_up_body = {
        "username": username.upper(), "first_name": "An", "middle_name": "Văn", "last_name": "Nguyễn",
        "email": email.upper(), "password": CUSTOMER_PASSWORD, "phone": "+84901234567", "phone_country_code": "VN",
    }  # fmt: skip
    registered_user = call(anonymous_client, "register", expect=201, body=sign_up_body)["user"]
    assert {field: registered_user[field] for field in sign_up_body if field != "password"} == {
        field: value for field, value in {**sign_up_body, "username": username, "email": email}.items() if field != "password"
    }
    assert registered_user["roles"] == ["customer"]
    call(anonymous_client, "login", body={"login": username, "password": CUSTOMER_PASSWORD})
    auth_token = call(anonymous_client, "login", body={"login": email, "password": CUSTOMER_PASSWORD})
    assert auth_token["user"]["email"] == email
    customer_client = type(anonymous_client)(shop_contract, auth_token["access_token"], auth_token["user"])
    assert call(customer_client, "getMe") == auth_token["user"]
    assert call(customer_client, "updateMe", body={"first_name": "Tour 2", "phone": None})["phone_country_code"] is None

    # Admin catalog
    parent_category = call(admin_client, "adminCreateCategory", expect=201, body={"slug": make_unique_text("tour"), "name": {"vi": "Cha"}})
    category = shop_data.create_category(parent_id=parent_category["id"])
    category_path = {"category_id": category["id"]}
    call(admin_client, "adminUpdateCategory", category_path, body={"position": 7})
    assert call(admin_client, "adminListCategories", query={"q": category["slug"]})["items"][0]["position"] == 7
    product_body = {
        "category_id": category["id"], "sku": make_unique_text("TOUR"), "stock_quantity": 8, "image_url": "https://example.com/a.png",
        "listings": [
            {"market_code": "vn", "name": "Loa", "description": "To", "price": 1000, "currency": "VND", "is_active": True},
            {"market_code": "intl", "name": "Speaker", "description": None, "price": 5, "currency": "USD", "is_active": False},
        ],
    }
    product = call(admin_client, "adminCreateProduct", expect=201, body=product_body)
    product_path = {"product_id": product["id"]}
    listings = [{field: listing[field] for field in listing if not field.endswith("_at")} for listing in product["listings"]]
    assert {**{field: product[field] for field in product_body}, "listings": listings} == product_body
    assert call(admin_client, "adminUpdateProduct", product_path, body={"stock_quantity": 9})["stock_quantity"] == 9
    assert call(admin_client, "adminSaveListing", {**product_path, "market_code": "vn"}, body={"name": "Loa", "price": 2000})["price"] == 2000
    call(admin_client, "adminRemoveListing", {**product_path, "market_code": "intl"}, expect=204)
    assert call(admin_client, "adminGetProduct", product_path, query={"include": "category"})["category"]["id"] == category["id"]
    assert call(admin_client, "adminListProducts", query={"q": product["sku"], "include": "category"})["items"][0]["id"] == product["id"]

    # Public catalog
    assert call(anonymous_client, "getCategory", category_path)["parent_id"] == parent_category["id"]
    assert len(call(anonymous_client, "listCategories", query={"filter[parent_id]": parent_category["id"]})["items"]) == 1
    public_product = call(anonymous_client, "getProduct", product_path, query={"include": "category"})
    assert public_product["price"] == 2000
    assert not {"stock_quantity", "is_active", "listings"} & public_product.keys(), "shoppers must not see admin fields"
    assert len(call(anonymous_client, "listProducts", query={"filter[category_id]": category["id"]})["items"]) == 1

    # Cart
    cart = call(customer_client, "addMyCartItem", body={"product_id": product["id"], "quantity": 2})
    item_path = {"cart_item_id": cart["items"][0]["id"]}
    assert call(customer_client, "updateMyCartItem", item_path, body={"quantity": 3})["total"] == 6000
    assert call(customer_client, "getMyCart")["item_count"] == 3
    assert call(customer_client, "removeMyCartItem", item_path)["items"] == []
    customer_client.call_operation("addMyCartItem", body={"product_id": product["id"]})
    call(customer_client, "emptyMyCart", expect=204)

    # Orders
    customer_client.call_operation("addMyCartItem", body={"product_id": product["id"]})
    order = call(customer_client, "placeOrder", expect=201, body=ORDER_BODY, headers={"Idempotency-Key": str(uuid.uuid4())})
    order_path = {"order_id": order["id"]}
    assert call(customer_client, "getMyOrder", order_path) == order
    assert call(customer_client, "listMyOrders", query={"include": "items"})["items"] == [order]
    call(customer_client, "payMyOrder", order_path, body={"payment_method": "fake_card"})
    call(admin_client, "adminShipOrder", order_path)
    call(admin_client, "adminDeliverOrder", order_path)
    assert call(admin_client, "adminGetOrder", order_path)["customer"]["email"] == email
    assert call(admin_client, "adminListOrders", query={"q": order["code"], "include": "customer,items"})["items"][0]["id"] == order["id"]
    call(customer_client, "cancelMyOrder", {"order_id": shop_data.place_order(customer_client, product)["id"]})
    call(admin_client, "adminCancelOrder", {"order_id": shop_data.place_order(customer_client, product)["id"]})

    # Admin session
    admin_account = read_demo_account("admin")
    session = call(anonymous_client, "adminStartSession", expect=201, body={"login": admin_account["email"], "password": admin_account["password"]})
    assert session["user"]["email"] == admin_account["email"]
    assert call(admin_client, "adminGetSession")["user"] == session["user"]
    new_admin = shop_data.register_admin()
    first_session = enter_password(shop_contract, new_admin.user["email"], CUSTOMER_PASSWORD)
    call(admin_client, "adminConfirmPassword", expect=204, body={"password": admin_account["password"]})
    setup_code = call(admin_client, "adminCreateSetupCode", {"user_id": new_admin.user["id"]}, expect=201)["setup_code"]
    secret_text = call(first_session, "adminStartTwoFactorSetup", body={"setup_code": setup_code})["secret"]
    confirmation = call(first_session, "adminConfirmTwoFactorSetup", body={"code": make_time_code(secret_text)})
    assert confirmation["session"]["next_step"] is None
    second_session = enter_password(shop_contract, new_admin.user["email"], CUSTOMER_PASSWORD)
    assert call(second_session, "adminVerifyTwoFactorCode", body={"code": make_time_code(secret_text, 1)})["next_step"] is None
    third_session = enter_password(shop_contract, new_admin.user["email"], CUSTOMER_PASSWORD)
    assert call(third_session, "adminUseRecoveryCode", body={"recovery_code": confirmation["recovery_codes"][0]})["next_step"] is None
    call(third_session, "adminEndSession", expect=204)
    third_session.expect_problem(401, "unauthenticated", "adminGetSession")
    assert call(second_session, "adminGetSession")["next_step"] is None
    assert call(admin_client, "adminListChanges", query={"filter[admin_id]": new_admin.user["id"]})["items"][0]["action"] == "admin.signed_out"

    # Markets
    assert [market["code"] for market in call(admin_client, "adminListMarkets")["items"]] == ["vn", "intl"]
    call(admin_client, "adminUpdateMarket", {"market_code": "vn"}, body={"is_default": True})

    # Users
    user_path = {"user_id": registered_user["id"]}
    call(admin_client, "adminConfirmPassword", expect=204, body={"password": admin_account["password"]})
    assert call(admin_client, "adminListUsers", query={"q": email})["items"] == [call(admin_client, "adminGetUser", user_path)]
    assert admin_client.call_operation("adminGetUser", user_path)["order_count"] == 3
    assert call(admin_client, "adminSetUserRoles", user_path, body={"roles": ["customer", "admin"]})["roles"] == ["admin", "customer"]
    other_path = {"user_id": shop_data.register_customer().user["id"]}
    assert call(admin_client, "adminBlockUser", other_path, body={"reason": "Test"})["blocked_reason"] == "Test"
    assert call(admin_client, "adminUnblockUser", other_path)["blocked_at"] is None

    # Removal and sign-out
    call(admin_client, "adminDeleteProduct", product_path, expect=204)
    call(admin_client, "adminDeleteCategory", category_path, expect=204)
    admin_client.call_operation("adminDeleteCategory", {"category_id": parent_category["id"]}, expect=204)
    call(customer_client, "logout", expect=204)
    customer_client.expect_problem(401, "unauthenticated", "getMe")

    assert called_operations == set(shop_contract.operation_map), "a new operation in the contract needs a step here"
