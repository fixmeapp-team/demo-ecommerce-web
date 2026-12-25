"""Requests at the same moment. The backend must serve several at once for this to mean anything."""

import uuid
from collections import Counter
from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor
from typing import Any

from support.shop_data import ORDER_BODY, WORLD_ORDER_BODY


def run_together(*request_callbacks: Callable[[], Any]) -> list[Any]:
    with ThreadPoolExecutor(len(request_callbacks)) as thread_pool:
        return [future.result() for future in [thread_pool.submit(callback) for callback in request_callbacks]]


def place_with_key(client, idempotency_key: str | None = None):
    return client.send_request("placeOrder", body=ORDER_BODY, headers={"Idempotency-Key": idempotency_key or str(uuid.uuid4())})


def count_statuses(responses) -> dict[int, int]:
    return dict(Counter(response.status_code for response in responses))


def test_the_last_unit_is_sold_once(shop_data):
    product = shop_data.create_product(stock_quantity=1)
    buyer_clients = [shop_data.register_customer() for _ in range(6)]
    for buyer_client in buyer_clients:
        buyer_client.call_operation("addMyCartItem", body={"product_id": product["id"]})

    responses = run_together(*[lambda client=buyer_client: place_with_key(client) for buyer_client in buyer_clients])

    assert count_statuses(responses) == {201: 1, 422: 5}
    assert shop_data.read_stock(product) == 0


def test_a_double_click_places_one_order(shop_data, customer_client):
    product = shop_data.create_product(stock_quantity=10)
    customer_client.call_operation("addMyCartItem", body={"product_id": product["id"]})
    idempotency_key = str(uuid.uuid4())

    responses = run_together(*[lambda: place_with_key(customer_client, idempotency_key)] * 5)

    assert count_statuses(responses) == {201: 1, 200: 4}
    assert len({response.json()["id"] for response in responses}) == 1
    assert shop_data.read_stock(product) == 9


def test_one_cart_becomes_one_order(shop_data, customer_client):
    product = shop_data.create_product(stock_quantity=10)
    customer_client.call_operation("addMyCartItem", body={"product_id": product["id"]})

    responses = run_together(*[lambda: place_with_key(customer_client)] * 5)

    assert count_statuses(responses) == {201: 1, 422: 4}
    assert shop_data.read_stock(product) == 9


def test_cart_keeps_every_add(shop_data, customer_client):
    product = shop_data.create_product()

    run_together(*[lambda: customer_client.call_operation("addMyCartItem", body={"product_id": product["id"]})] * 10)

    assert [item["quantity"] for item in customer_client.call_operation("getMyCart")["items"]] == [10]


def test_first_use_makes_one_cart_per_market(shop_data, customer_client):
    product = shop_data.create_world_product()

    def add_item(market_code):
        return customer_client.call_operation("addMyCartItem", body={"product_id": product["id"]}, headers={"X-Market": market_code})

    run_together(*[lambda code=market_code: add_item(code) for market_code in ["vn", "intl"] * 4])

    for market_code in ["vn", "intl"]:
        cart = customer_client.call_operation("getMyCart", headers={"X-Market": market_code})
        assert [item["quantity"] for item in cart["items"]] == [4]


def test_last_unit_goes_to_one_market(shop_data, customer_client):
    product, other_client = shop_data.create_world_product(stock_quantity=1), shop_data.register_customer()
    customer_client.call_operation("addMyCartItem", body={"product_id": product["id"]})
    other_client.call_operation("addMyCartItem", body={"product_id": product["id"]}, headers={"X-Market": "intl"})

    responses = run_together(
        lambda: place_with_key(customer_client),
        lambda: other_client.send_request("placeOrder", body=WORLD_ORDER_BODY, headers={"X-Market": "intl", "Idempotency-Key": str(uuid.uuid4())}),
    )

    assert count_statuses(responses) == {201: 1, 422: 1}
    assert shop_data.read_stock(product) == 0


def test_shipping_and_canceling_exclude_each_other(shop_data, admin_client, customer_client):
    product = shop_data.create_product(stock_quantity=10)
    for _ in range(5):
        order = shop_data.place_order(customer_client, product)
        shop_data.move_order(customer_client, order, "paid")
        order_path = {"order_id": order["id"]}
        stock_before = shop_data.read_stock(product)

        ship_response, cancel_response = run_together(
            lambda path=order_path: admin_client.send_request("adminShipOrder", path),
            lambda path=order_path: customer_client.send_request("cancelMyOrder", path),
        )

        assert {ship_response.status_code, cancel_response.status_code} == {200, 409}
        is_canceled = cancel_response.status_code == 200
        assert shop_data.read_stock(product) == stock_before + (1 if is_canceled else 0)


def test_two_admins_edit_two_markets(shop_data, admin_client):
    product = shop_data.create_product()
    for round_number in range(5):
        if round_number % 2:
            admin_client.call_operation("adminRemoveListing", {"product_id": product["id"], "market_code": "intl"}, expect=204)
        run_together(
            *[lambda market_code=market_code: shop_data.save_listing(product, market_code, name=f"{market_code} {round_number}") for market_code in ("vn", "intl")]
        )
        listings = admin_client.call_operation("adminGetProduct", {"product_id": product["id"]})["listings"]
        assert [listing["name"] for listing in listings] == [f"vn {round_number}", f"intl {round_number}"]
