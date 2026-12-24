"""Where the shop sells, and which market an answer is for."""

import uuid

import pytest

from support.shop_data import ORDER_BODY, UNKNOWN_ID, WORLD_ORDER_BODY


def test_default_market_comes_first(anonymous_client):
    markets = anonymous_client.call_operation("listMarkets")["items"]
    assert [(market["code"], market["locale"], market["currency"], market["country_code"], market["is_default"]) for market in markets] == [
        ("vn", "vi-VN", "VND", "VN", True),
        ("intl", "en-US", "USD", None, False),
    ]


@pytest.mark.parametrize(("header_map", "expected_market"), [({}, "vn"), ({"X-Market": "vn"}, "vn"), ({"X-Market": "intl"}, "intl")])
def test_answers_name_their_market(anonymous_client, header_map, expected_market):
    response = anonymous_client.send_request("listProducts", headers=header_map)
    assert response.headers["Content-Market"] == expected_market
    assert "X-Market" in response.headers["Vary"]


def test_each_market_shows_its_own_listing(anonymous_client, admin_client, shop_data):
    product = shop_data.create_product(price=490_000)
    product_path = {"product_id": product["id"]}

    def read_offer(market_code):
        shop_product = anonymous_client.call_operation("getProduct", product_path, headers={"X-Market": market_code})
        return shop_product["name"], shop_product["price"], shop_product["currency"]

    anonymous_client.expect_problem(404, "not_found", "getProduct", product_path, headers={"X-Market": "intl"})
    shop_data.save_listing(product, "intl", name="Speaker", price=1999, currency="USD")
    assert read_offer("intl") == ("Speaker", 1999, "USD")
    assert read_offer("vn") == ("Sản phẩm thử", 490_000, "VND")
    admin_client.call_operation("adminRemoveListing", {**product_path, "market_code": "vn"}, expect=204)
    anonymous_client.expect_problem(404, "not_found", "getProduct", product_path, headers={"X-Market": "vn"})
    assert read_offer("intl") == ("Speaker", 1999, "USD")


@pytest.mark.parametrize("market_code", ["fr", "", "VN"])
@pytest.mark.parametrize(
    ("operation_id", "path_values"),
    [("listCategories", None), ("getCategory", {"category_id": UNKNOWN_ID}), ("listProducts", None), ("getProduct", {"product_id": UNKNOWN_ID})],
)
def test_another_market_is_never_used_instead(anonymous_client, operation_id, path_values, market_code):
    anonymous_client.expect_problem(400, "unknown_market", operation_id, path_values, headers={"X-Market": market_code})


@pytest.mark.parametrize(
    ("language", "market_code", "expected_language"),
    [("", "intl", "en"), ("fr", "intl", "en"), ("vi", "intl", "vi"), ("", "vn", "vi"), ("en", "vn", "en"), ("", "fr", "vi")],
)
def test_messages_follow_the_market(anonymous_client, language, market_code, expected_language):
    response = anonymous_client.send_request("getProduct", {"product_id": UNKNOWN_ID}, language=language, headers={"X-Market": market_code})
    assert response.headers["Content-Language"] == expected_language


def test_each_market_has_its_own_cart(shop_data, customer_client):
    product, vietnam_only = shop_data.create_world_product(), shop_data.create_product()

    def call_cart(market_code, operation_id="getMyCart", path_values=None, **options):
        return customer_client.call_operation(operation_id, path_values, headers={"X-Market": market_code}, **options)

    vietnam_cart = call_cart("vn", "addMyCartItem", body={"product_id": product["id"], "quantity": 2})
    assert (vietnam_cart["market_code"], vietnam_cart["currency"], vietnam_cart["total"]) == ("vn", "VND", 980_000)
    world_cart = call_cart("intl", "addMyCartItem", body={"product_id": product["id"]})
    assert (world_cart["market_code"], world_cart["currency"], world_cart["total"]) == ("intl", "USD", 1999)
    assert call_cart("vn") == vietnam_cart

    customer_client.expect_problem(
        422, "validation_failed", "addMyCartItem", body={"product_id": vietnam_only["id"]}, headers={"X-Market": "intl"}, field_errors={"product_id": "not_found"}
    )
    item_path = {"cart_item_id": vietnam_cart["items"][0]["id"]}
    customer_client.expect_problem(404, "not_found", "updateMyCartItem", item_path, body={"quantity": 5}, headers={"X-Market": "intl"})
    customer_client.expect_problem(404, "not_found", "removeMyCartItem", item_path, headers={"X-Market": "intl"})
    call_cart("intl", "emptyMyCart", expect=204)
    assert call_cart("vn") == vietnam_cart


@pytest.mark.parametrize("operation_id", ["getMyCart", "emptyMyCart"])
def test_carts_need_a_known_market(customer_client, operation_id):
    customer_client.expect_problem(400, "unknown_market", operation_id, headers={"X-Market": "fr"})


def test_orders_keep_their_market(shop_data, admin_client, customer_client):
    product = shop_data.create_world_product()
    world_order = shop_data.place_world_order(customer_client, product)
    vietnam_order = shop_data.place_order(customer_client, product)
    assert [(order["market_code"], order["currency"], order["total"], order["items"][0]["name"]) for order in (world_order, vietnam_order)] == [
        ("intl", "USD", 1999, "Speaker"),
        ("vn", "VND", 490_000, "Sản phẩm thử"),
    ]
    assert {key: world_order["shipping_address"][key] for key in WORLD_ORDER_BODY["shipping_address"]} == WORLD_ORDER_BODY["shipping_address"]

    listed_orders = customer_client.call_operation("listMyOrders", headers={"X-Market": "vn"})["items"]
    assert {order["currency"] for order in listed_orders} == {"USD", "VND"}
    order_path = {"order_id": world_order["id"]}
    paid_order = customer_client.call_operation("payMyOrder", order_path, body={"payment_method": "fake_card"}, headers={"X-Market": "vn"})
    assert (paid_order["status"], paid_order["currency"]) == ("paid", "USD")

    customer_filter = {"filter[user_id]": customer_client.user["id"], "sort": "-total"}
    world_orders = admin_client.call_operation("adminListOrders", query={**customer_filter, "market": "intl"})["items"]
    assert [order["id"] for order in world_orders] == [world_order["id"]]
    admin_client.expect_problem(400, "bad_request", "adminListOrders", query=customer_filter, field_errors={"market": "required"})


@pytest.mark.parametrize(
    ("market_code", "changed_fields", "field_errors"),
    [
        ("vn", {"country_code": "US"}, {"country_code": "not_supported"}),
        ("intl", {"country_code": "VN"}, {"country_code": "not_supported"}),
        ("intl", {"region": None, "postal_code": None}, {"region": "required", "postal_code": "required"}),
        ("intl", {"postal_code": "123"}, {"postal_code": "invalid_format"}),
    ],
)
def test_addresses_are_checked_for_their_country(shop_data, customer_client, market_code, changed_fields, field_errors):
    market_header = {"X-Market": market_code}
    customer_client.call_operation("addMyCartItem", body={"product_id": shop_data.create_world_product()["id"]}, headers=market_header)
    customer_client.expect_problem(
        422,
        "validation_failed",
        "placeOrder",
        body={"shipping_address": {**WORLD_ORDER_BODY["shipping_address"], **changed_fields}},
        headers={**market_header, "Idempotency-Key": str(uuid.uuid4())},
        field_errors={f"shipping_address.{field}": code for field, code in field_errors.items()},
    )


def test_a_key_belongs_to_its_market(shop_data, customer_client):
    product, header_map = shop_data.create_world_product(), {"Idempotency-Key": str(uuid.uuid4())}
    customer_client.call_operation("addMyCartItem", body={"product_id": product["id"]})
    customer_client.call_operation("placeOrder", expect=201, body=ORDER_BODY, headers=header_map)
    customer_client.expect_problem(409, "idempotency_key_reused", "placeOrder", body=ORDER_BODY, headers={**header_map, "X-Market": "intl"})
