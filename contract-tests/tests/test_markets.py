"""Where the shop sells, and which market an answer is for."""

import pytest

from support.shop_data import UNKNOWN_ID


def test_default_market_comes_first(anonymous_client):
    markets = anonymous_client.call_operation("listMarkets")["items"]
    assert [(market["code"], market["locale"], market["currency"], market["is_default"]) for market in markets] == [
        ("vn", "vi-VN", "VND", True),
        ("intl", "en-US", "USD", False),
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
    product, vietnam_only = shop_data.create_product(price=490_000), shop_data.create_product()
    shop_data.save_listing(product, "intl", name="Speaker", price=1999, currency="USD")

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
