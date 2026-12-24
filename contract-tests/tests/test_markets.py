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
