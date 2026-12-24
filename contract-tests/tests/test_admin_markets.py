"""Admins change the markets: which are open, and which one is the default."""

from concurrent.futures import ThreadPoolExecutor

import pytest

from support.shop_data import WORLD_ORDER_BODY, make_unique_text

WORLD_PATH = {"market_code": "intl"}
WORLD_HEADER = {"X-Market": "intl"}


@pytest.fixture
def change_market(admin_client, shop_data):
    """Changes a market for one test."""

    def send_change(market_code, **fields):
        return admin_client.call_operation("adminUpdateMarket", {"market_code": market_code}, body=fields)

    yield send_change
    shop_data.reset_markets()


def read_default_codes(client):
    return [market["code"] for market in client.call_operation("adminListMarkets")["items"] if market["is_default"]]


def test_the_shop_follows_the_default_market(anonymous_client, admin_client, shop_data, change_market):
    assert shop_data.set_default_market("intl")["is_default"] is True
    assert read_default_codes(admin_client) == ["intl"]
    assert anonymous_client.call_operation("listMarkets")["items"][0]["code"] == "intl"
    assert anonymous_client.send_request("listProducts").headers["Content-Market"] == "intl"
    languages = anonymous_client.call_operation("listLanguages")["items"]
    assert [(language["code"], language["is_default"]) for language in languages] == [("en", True), ("vi", False)]
    english_problem = anonymous_client.expect_problem(401, "unauthenticated", "getMe", language="en")
    assert anonymous_client.expect_problem(401, "unauthenticated", "getMe", language="fr") == english_problem

    category_body = {"slug": make_unique_text("set"), "name": {"vi": "Loa"}}
    admin_client.expect_problem(422, "validation_failed", "adminCreateCategory", body=category_body, field_errors={"name": "missing_default_language"})
    assert shop_data.create_category(name={"en": "Speakers"})["name"] == {"en": "Speakers"}


def test_missing_names_stop_a_new_default(admin_client, shop_data):
    category = shop_data.create_category(name={"vi": "Loa"})
    problem = admin_client.expect_problem(409, "names_missing", "adminUpdateMarket", WORLD_PATH, body={"is_default": True})
    missing_page = admin_client.call_operation("adminListCategories", query={"filter[missing_language]": "en", "include_total": "true", "limit": 100})
    assert category["id"] in {item["id"] for item in missing_page["items"]}
    assert [(error["field"], error["code"]) for error in problem["errors"]] == [("categories", "missing_name")]
    assert str(missing_page["total_count"]) in problem["errors"][0]["message"]
    assert read_default_codes(admin_client) == ["vn"]


def test_the_default_market_stays_open(admin_client, change_market):
    def close_vietnam():
        admin_client.expect_problem(409, "invalid_state", "adminUpdateMarket", {"market_code": "vn"}, body={"is_active": False})

    close_vietnam()
    change_market("intl", is_active=False)
    # Now it is also the last one.
    close_vietnam()
    admin_client.expect_problem(409, "invalid_state", "adminUpdateMarket", WORLD_PATH, body={"is_default": True})


def test_a_closed_market_keeps_its_carts_and_orders(anonymous_client, admin_client, customer_client, shop_data, change_market):
    product = shop_data.create_world_product()
    paid_order, open_order = (shop_data.place_world_order(customer_client, product) for _ in range(2))
    customer_client.call_operation("addMyCartItem", body={"product_id": product["id"]}, headers=WORLD_HEADER)
    world_cart = customer_client.call_operation("getMyCart", headers=WORLD_HEADER)

    assert change_market("intl", is_active=False)["is_active"] is False
    assert [market["code"] for market in anonymous_client.call_operation("listMarkets")["items"]] == ["vn"]
    anonymous_client.expect_problem(400, "unknown_market", "listProducts", headers=WORLD_HEADER)
    customer_client.expect_problem(400, "unknown_market", "getMyCart", headers=WORLD_HEADER)
    customer_client.expect_problem(
        400, "unknown_market", "placeOrder", body=WORLD_ORDER_BODY, headers={**WORLD_HEADER, "Idempotency-Key": make_unique_text("closed")}
    )

    shop_data.move_order(customer_client, paid_order, "delivered")
    shop_data.move_order(customer_client, open_order, "canceled")
    world_query = {"market": "intl", "sort": "-total", "filter[user_id]": customer_client.user["id"]}
    world_orders = admin_client.call_operation("adminListOrders", query=world_query)["items"]
    assert {order["status"] for order in world_orders} == {"delivered", "canceled"}

    change_market("intl", is_active=True)
    assert customer_client.call_operation("getMyCart", headers=WORLD_HEADER)["items"][0]["id"] == world_cart["items"][0]["id"]


def test_name_and_position_change(anonymous_client, admin_client, change_market):
    changed_market = change_market("intl", name="World", position=0)
    assert (changed_market["name"], changed_market["position"]) == ("World", 0)
    assert [market["code"] for market in admin_client.call_operation("adminListMarkets")["items"]] == ["intl", "vn"]
    # The shop always shows the default first.
    assert [market["name"] for market in anonymous_client.call_operation("listMarkets")["items"]] == ["Việt Nam", "World"]


@pytest.mark.parametrize(
    ("body", "field_errors"),
    [
        ({"currency": "EUR"}, {"currency": "not_changeable"}),
        ({"code": "us", "locale": "en-GB", "country_code": "US"}, dict.fromkeys(["code", "locale", "country_code"], "not_changeable")),
        ({"is_default": False}, {"is_default": "invalid_value"}),
        ({"name": "", "position": -1, "is_active": "no"}, {"name": "required", "position": "out_of_range", "is_active": "invalid_type"}),
        ({"name": "a" * 256}, {"name": "too_long"}),
    ],
)
def test_wrong_changes_are_refused(admin_client, body, field_errors):
    admin_client.expect_problem(422, "validation_failed", "adminUpdateMarket", WORLD_PATH, body=body, field_errors=field_errors)


def test_there_is_always_one_default(admin_client, shop_data, change_market):
    shop_data.set_default_market("intl")
    for _ in range(5):
        with ThreadPoolExecutor(4) as executor:
            changes = [executor.submit(change_market, market_code, is_default=True) for market_code in ["vn", "intl"] * 2]
        assert all(change.result()["is_default"] for change in changes)
        assert len(read_default_codes(admin_client)) == 1


def test_no_name_slips_in_while_the_default_changes(admin_client, shop_data, change_market):
    for round_number in range(5):
        shop_data.set_default_market("intl")
        shop_data.set_default_market("vn")
        body = {"slug": make_unique_text("race"), "name": {"vi": f"Loa {round_number}"}}
        with ThreadPoolExecutor(2) as executor:
            created = executor.submit(admin_client.send_request, "adminCreateCategory", body=body)
            changed = executor.submit(admin_client.send_request, "adminUpdateMarket", WORLD_PATH, body={"is_default": True})
        status_codes = (created.result().status_code, changed.result().status_code)
        assert status_codes in {(201, 409), (422, 200)}
        if created.result().status_code == 201:
            shop_data.category_ids.append(created.result().json()["id"])
