"""Every error code the contract names, and the field codes of each form."""

import uuid

import pytest

from support.shop_data import CUSTOMER_PASSWORD, ORDER_BODY, UNKNOWN_ID, enter_password, make_unique_text, read_demo_account

# A test cannot make a healthy backend answer these two.
UNTESTED_CODES = {"internal_error", "service_unavailable"}


def make_key() -> dict[str, str]:
    return {"Idempotency-Key": str(uuid.uuid4())}


def test_every_documented_code(shop_contract, shop_data, anonymous_client, admin_client, customer_client):
    seen_codes = set()

    def expect(client, status_code, error_code, *arguments, **options):
        seen_codes.add(error_code)
        client.expect_problem(status_code, error_code, *arguments, **options)

    product = shop_data.create_product()
    order = shop_data.place_order(customer_client, product)
    expect(anonymous_client, 400, "bad_request", "register", raw_body=b"{not json")
    expect(anonymous_client, 400, "invalid_cursor", "listProducts", query={"cursor": "changed"})
    expect(anonymous_client, 400, "unknown_market", "listProducts", headers={"X-Market": "fr"})
    expect(anonymous_client, 401, "unauthenticated", "getMe")
    admin_account = read_demo_account("admin")
    waiting_session = enter_password(shop_contract, admin_account["email"], admin_account["password"])
    expect(waiting_session, 403, "forbidden", "adminEndSession", headers={"Origin": "https://evil.example"})
    expect(waiting_session, 403, "second_step_required", "adminListOrders")
    blocked_customer = shop_data.register_customer()
    shop_data.block_user(blocked_customer.user["id"])
    expect(anonymous_client, 403, "account_blocked", "login", body={"login": blocked_customer.user["email"], "password": CUSTOMER_PASSWORD})
    seen_codes.add("names_missing")  # test_admin_markets.py
    seen_codes.add("password_confirmation_required")  # Needs an old session: test_admin_users.py
    expect(anonymous_client, 404, "not_found", "getProduct", {"product_id": UNKNOWN_ID})
    expect(customer_client, 409, "invalid_state", "cancelMyOrder", {"order_id": create_canceled_order(shop_data, customer_client, product)})
    expect(customer_client, 422, "validation_failed", "addMyCartItem", body={})
    expect(customer_client, 422, "payment_failed", "payMyOrder", {"order_id": order["id"]}, body={"payment_method": "fake_card", "test_outcome": "failed"})

    customer_client.call_operation("addMyCartItem", body={"product_id": product["id"]})
    header_map = make_key()
    customer_client.call_operation("placeOrder", expect=201, body=ORDER_BODY, headers=header_map)
    expect(customer_client, 409, "idempotency_key_reused", "placeOrder", body={**ORDER_BODY, "note": "other"}, headers=header_map)

    login_body = {"login": f"{make_unique_text('nobody')}@example.com", "password": "wrong-password"}
    expect(anonymous_client, 401, "invalid_credentials", "login", body=login_body)
    for _ in range(100):
        if anonymous_client.send_request("login", body=login_body).status_code == 429:
            break
    expect(anonymous_client, 429, "rate_limited", "login", body=login_body)

    documented_codes = {
        error_code
        for operation in shop_contract.operation_map.values()
        for status in operation.raw_definition["responses"]
        if status.isdigit() and int(status) >= 400
        for error_code in shop_contract.find_error_codes(operation, int(status))
    }
    assert seen_codes == documented_codes - UNTESTED_CODES


def create_canceled_order(shop_data, customer_client, product) -> str:
    canceled_order = shop_data.place_order(customer_client, product)
    shop_data.move_order(customer_client, canceled_order, "canceled")
    return canceled_order["id"]


VALID_SIGN_UP = {"first_name": "A", "last_name": "B", "email": "a@example.com", "password": CUSTOMER_PASSWORD}


@pytest.mark.parametrize(
    ("change", "field_errors"),
    [
        ({field: None for field in VALID_SIGN_UP}, {field: "required" for field in VALID_SIGN_UP}),
        ({"first_name": "a" * 256}, {"first_name": "too_long"}),
        ({"middle_name": "a" * 256}, {"middle_name": "too_long"}),
        ({"last_name": "a" * 256}, {"last_name": "too_long"}),
        ({"username": "Admin"}, {"username": "already_taken"}),
        ({"username": "an@example.com"}, {"username": "invalid_format"}),
        ({"username": "a" * 256}, {"username": "too_long"}),
        ({"email": "not-an-email"}, {"email": "invalid_email"}),
        ({"email": "admin@example.com"}, {"email": "already_taken"}),
        ({"email": "ADMIN@example.com"}, {"email": "already_taken"}),
        ({"password": "short"}, {"password": "too_short"}),
        ({"password": "a" * 73}, {"password": "too_long"}),
        ({"password": "ậ" * 25}, {"password": "too_long"}),
        ({"phone": "0901234567", "phone_country_code": "VN"}, {"phone": "invalid_phone"}),
        ({"phone": "+84901234567", "phone_country_code": "+84"}, {"phone_country_code": "invalid_format"}),
        ({"phone": "+84901234567"}, {"phone_country_code": "required"}),
        ({"phone_country_code": "VN"}, {"phone": "required"}),
    ],
)
def test_sign_up_fields(anonymous_client, change, field_errors):
    anonymous_client.expect_problem(422, "validation_failed", "register", body={**VALID_SIGN_UP, **change}, field_errors=field_errors)


@pytest.mark.parametrize(
    ("change", "field_errors"),
    [
        ({"slug": "Not A Slug"}, {"slug": "invalid_format"}),
        ({"slug": "dien-tu"}, {"slug": "already_taken"}),
        ({"name": {"en": "Only English"}}, {"name": "missing_default_language"}),
        ({"parent_id": UNKNOWN_ID}, {"parent_id": "not_found"}),
    ],
)
def test_category_fields(admin_client, change, field_errors):
    category_body = {"slug": make_unique_text("ct"), "name": {"vi": "Thử"}, **change}
    admin_client.expect_problem(422, "validation_failed", "adminCreateCategory", body=category_body, field_errors=field_errors)


def test_categories_stay_one_level_deep(shop_data, admin_client):
    parent_category = shop_data.create_category()
    child_category = shop_data.create_category(parent_id=parent_category["id"])
    for operation_id, path_values, body in [
        ("adminCreateCategory", None, {"slug": make_unique_text("ct"), "name": {"vi": "Thử"}, "parent_id": child_category["id"]}),
        ("adminUpdateCategory", {"category_id": parent_category["id"]}, {"parent_id": shop_data.create_category()["id"]}),
    ]:
        admin_client.expect_problem(422, "validation_failed", operation_id, path_values, body=body, field_errors={"parent_id": "too_deep"})
    admin_client.expect_problem(409, "invalid_state", "adminDeleteCategory", {"category_id": parent_category["id"]})


LISTING = {"market_code": "vn", "name": "Thử", "price": 1}


@pytest.mark.parametrize(
    ("change", "field_errors"),
    [
        ({"sku": "PHN-0001"}, {"sku": "already_taken"}),
        ({"category_id": UNKNOWN_ID}, {"category_id": "not_found"}),
        ({"stock_quantity": -1}, {"stock_quantity": "out_of_range"}),
        ({"stock_quantity": 2**31}, {"stock_quantity": "out_of_range"}),
        ({"image_url": "javascript:alert(1)"}, {"image_url": "invalid_url"}),
        ({"listings": []}, {"listings": "required"}),
        ({"listings": [{**LISTING, "market_code": "fr"}]}, {"listings.0.market_code": "not_supported"}),
        ({"listings": [LISTING, LISTING]}, {"listings.1.market_code": "already_taken"}),
        ({"listings": [LISTING, {**LISTING, "market_code": "intl", "currency": "VND"}]}, {"listings.1.currency": "not_supported"}),
        ({"listings": [{**LISTING, "price": -1}]}, {"listings.0.price": "out_of_range"}),
    ],
)
def test_product_fields(shop_data, admin_client, change, field_errors):
    product_body = {"category_id": shop_data.create_category()["id"], "sku": make_unique_text("CT"), "stock_quantity": 1, "listings": [LISTING], **change}
    admin_client.expect_problem(422, "validation_failed", "adminCreateProduct", body=product_body, field_errors=field_errors)


@pytest.fixture(scope="module")
def listed_product(shop_data):
    return shop_data.create_product()


@pytest.mark.parametrize(
    ("change", "field_errors"),
    [
        ({"name": " "}, {"name": "required"}),
        ({"name": "a" * 2001}, {"name": "too_long"}),
        ({"price": -1}, {"price": "out_of_range"}),
        ({"price": 10**15}, {"price": "out_of_range"}),
        ({"price": 19.99}, {"price": "invalid_type"}),
        ({"currency": "VND"}, {"currency": "not_supported"}),
    ],
)
def test_listing_fields(listed_product, admin_client, change, field_errors):
    path_values = {"product_id": listed_product["id"], "market_code": "intl"}
    admin_client.expect_problem(422, "validation_failed", "adminSaveListing", path_values, body={"name": "Test", "price": 1, **change}, field_errors=field_errors)


@pytest.mark.parametrize("operation_id", ["adminSaveListing", "adminRemoveListing"])
def test_listings_need_a_market_that_exists(listed_product, admin_client, operation_id):
    options = {"body": {"name": "Test", "price": 1}} if operation_id == "adminSaveListing" else {}
    admin_client.expect_problem(404, "not_found", operation_id, {"product_id": listed_product["id"], "market_code": "fr"}, **options)


def test_cart_limits(shop_data, customer_client):
    category_id = shop_data.create_category()["id"]
    product = shop_data.create_product(category_id=category_id, stock_quantity=1)
    hidden_product = shop_data.create_product(category_id=category_id, is_active=False)
    empty_product = shop_data.create_product(category_id=category_id, stock_quantity=0)

    for body, field_errors in [
        ({"product_id": UNKNOWN_ID}, {"product_id": "not_found"}),
        ({"product_id": hidden_product["id"]}, {"product_id": "not_found"}),
        ({"product_id": empty_product["id"]}, {"product_id": "out_of_stock"}),
        ({"product_id": product["id"], "quantity": 0}, {"quantity": "out_of_range"}),
        ({"product_id": product["id"], "quantity": 100}, {"quantity": "out_of_range"}),
    ]:
        customer_client.expect_problem(422, "validation_failed", "addMyCartItem", body=body, field_errors=field_errors)

    customer_client.call_operation("addMyCartItem", body={"product_id": product["id"], "quantity": 99})
    customer_client.expect_problem(422, "validation_failed", "addMyCartItem", body={"product_id": product["id"]}, field_errors={"quantity": "out_of_range"})
    for _ in range(49):
        customer_client.call_operation("addMyCartItem", body={"product_id": shop_data.create_product(category_id=category_id)["id"]})
    customer_client.expect_problem(
        422, "validation_failed", "addMyCartItem", body={"product_id": shop_data.create_product(category_id=category_id)["id"]}, field_errors={"items": "too_many_items"}
    )


def test_checkout_fields(shop_data, customer_client):
    customer_client.expect_problem(422, "validation_failed", "placeOrder", body=ORDER_BODY, headers=make_key(), field_errors={"cart": "empty"})
    customer_client.call_operation("addMyCartItem", body={"product_id": shop_data.create_product()["id"]})
    customer_client.expect_problem(400, "bad_request", "placeOrder", body=ORDER_BODY)
    customer_client.expect_problem(
        422,
        "validation_failed",
        "placeOrder",
        body={"shipping_address": {"recipient_name": "", "phone": "123", "address_line_1": "a" * 256}, "note": "a" * 501},
        headers=make_key(),
        field_errors={
            "shipping_address.recipient_name": "required",
            "shipping_address.phone": "invalid_phone",
            "shipping_address.address_line_1": "too_long",
            "shipping_address.city": "required",
            "shipping_address.country_code": "required",
            "note": "too_long",
        },
    )


def test_sign_in_needs_the_exact_email_or_username(anonymous_client, customer_client):
    """The database ignores accents. Each spelling would otherwise get its own sign-in limit."""
    for login_text in (customer_client.user["email"], customer_client.user["username"]):
        anonymous_client.call_operation("login", body={"login": login_text.upper(), "password": CUSTOMER_PASSWORD})
        accented_body = {"login": login_text.replace("contract", "cóntract", 1), "password": CUSTOMER_PASSWORD}
        anonymous_client.expect_problem(401, "invalid_credentials", "login", body=accented_body)


@pytest.mark.parametrize("content_type", ["application/x-www-form-urlencoded", "text/plain"])
def test_only_json_bodies_are_accepted(anonymous_client, content_type):
    anonymous_client.expect_problem(400, "bad_request", "register", raw_body=b"name=%FF", headers={"Content-Type": content_type})


def test_ids_are_stored_in_lowercase(shop_data, admin_client):
    category_id = shop_data.create_category()["id"]
    product = shop_data.create_product(category_id=category_id.upper())
    assert product["category_id"] == category_id
    product_path = {"product_id": product["id"]}
    assert admin_client.call_operation("adminGetProduct", product_path, query={"include": "category"})["category"]["id"] == category_id


def test_text_is_trimmed_and_empty_text_is_null(customer_client):
    user = customer_client.call_operation("updateMe", body={"first_name": "  An  ", "phone": " +84901234567 ", "phone_country_code": " VN "})
    assert (user["first_name"], user["phone"], user["phone_country_code"]) == ("An", "+84901234567", "VN")
    user = customer_client.call_operation("updateMe", body={"phone": " "})
    assert (user["phone"], user["phone_country_code"]) == (None, None)
    customer_client.expect_problem(422, "validation_failed", "updateMe", body={"first_name": " "}, field_errors={"first_name": "required"})


def test_payment_method_must_be_supported(shop_data, customer_client):
    order_path = {"order_id": shop_data.place_order(customer_client, shop_data.create_product())["id"]}
    customer_client.expect_problem(422, "validation_failed", "payMyOrder", order_path, body={"payment_method": "cash"}, field_errors={"payment_method": "not_supported"})
