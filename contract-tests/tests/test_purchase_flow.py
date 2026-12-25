"""Stock, prices and order steps from sign-up to delivery."""

import uuid

import pytest

from support.shop_data import ORDER_BODY, UNKNOWN_ID

ORDER_STATUSES = ["pending_payment", "paid", "shipped", "delivered", "canceled"]


def test_purchase_from_cart_to_delivery(shop_data, admin_client, customer_client):
    first_product = shop_data.create_product(price=100_000, stock_quantity=5)
    second_product = shop_data.create_product(price=30_000, stock_quantity=1)
    customer_client.call_operation("addMyCartItem", body={"product_id": first_product["id"], "quantity": 2})
    cart = customer_client.call_operation("addMyCartItem", body={"product_id": second_product["id"]})
    assert (cart["subtotal"], cart["total"], cart["item_count"]) == (230_000, 230_000, 3)

    order = customer_client.call_operation("placeOrder", expect=201, body={**ORDER_BODY, "note": "Gọi trước"}, headers={"Idempotency-Key": str(uuid.uuid4())})
    assert order["status"] == "pending_payment"
    assert (order["subtotal"], order["shipping_fee"], order["total"]) == (230_000, 0, 230_000)
    assert [item["line_total"] for item in order["items"]] == [200_000, 30_000]
    assert order["note"] == "Gọi trước"
    assert (shop_data.read_stock(first_product), shop_data.read_stock(second_product)) == (3, 0)
    assert customer_client.call_operation("getMyCart")["items"] == []

    order_path = {"order_id": order["id"]}
    assert customer_client.call_operation("payMyOrder", order_path, body={"payment_method": "fake_card"})["status"] == "paid"
    assert admin_client.call_operation("adminShipOrder", order_path)["status"] == "shipped"
    assert admin_client.call_operation("adminDeliverOrder", order_path)["status"] == "delivered"

    final_order = customer_client.call_operation("getMyOrder", order_path)
    assert final_order["created_at"] <= final_order["paid_at"] <= final_order["shipped_at"] <= final_order["delivered_at"]
    assert final_order["canceled_at"] is None
    assert "customer" not in final_order


def test_order_keeps_its_names_and_prices(shop_data, admin_client, customer_client):
    product = shop_data.create_product(price=1000)
    order = shop_data.place_order(customer_client, product)
    shop_data.save_listing(product, price=9999, name="Tên mới")
    admin_client.call_operation("adminDeleteProduct", {"product_id": product["id"]}, expect=204)
    assert customer_client.call_operation("getMyOrder", {"order_id": order["id"]}) == order


def test_cart_flags_what_cannot_be_ordered(shop_data, admin_client, customer_client):
    product = shop_data.create_product(stock_quantity=5, price=1000)
    cart = customer_client.call_operation("addMyCartItem", body={"product_id": product["id"], "quantity": 3})
    item_field = f"cart.items.{cart['items'][0]['id']}"

    for stock_quantity, is_active, expected_state, error_code in [
        (2, True, (True, 2, 4500), "out_of_stock"),
        (0, True, (False, 0, 4500), "out_of_stock"),
        (5, False, (False, 0, 4500), "not_available"),
        (5, None, (False, 0, 4500), "not_available"),
    ]:
        admin_client.call_operation("adminUpdateProduct", {"product_id": product["id"]}, body={"stock_quantity": stock_quantity})
        if is_active is None:
            admin_client.call_operation("adminRemoveListing", {"product_id": product["id"], "market_code": "vn"}, expect=204)
        else:
            shop_data.save_listing(product, price=1500, is_active=is_active)
        cart = customer_client.call_operation("getMyCart")
        assert (cart["items"][0]["is_available"], cart["items"][0]["available_quantity"], cart["total"]) == expected_state
        customer_client.expect_problem(
            422, "validation_failed", "placeOrder", body=ORDER_BODY, headers={"Idempotency-Key": str(uuid.uuid4())}, field_errors={item_field: error_code}
        )
    assert customer_client.call_operation("listMyOrders")["items"] == []


@pytest.mark.parametrize("current_status", ORDER_STATUSES)
@pytest.mark.parametrize(
    ("operation_id", "allowed_statuses", "restores_stock"),
    [
        ("payMyOrder", ["pending_payment"], False),
        ("cancelMyOrder", ["pending_payment", "paid"], True),
        ("adminShipOrder", ["paid"], False),
        ("adminDeliverOrder", ["shipped"], False),
        ("adminCancelOrder", ["pending_payment", "paid", "shipped"], True),
    ],
)
def test_order_steps_follow_the_status_table(shop_data, admin_client, customer_client, operation_id, allowed_statuses, restores_stock, current_status):
    product = shop_data.create_product(stock_quantity=10)
    order = shop_data.place_order(customer_client, product, quantity=4)
    shop_data.move_order(customer_client, order, current_status)
    stock_before = shop_data.read_stock(product)

    client = admin_client if operation_id.startswith("admin") else customer_client
    options = {"body": {"payment_method": "fake_card"}} if operation_id == "payMyOrder" else {}
    order_path = {"order_id": order["id"]}

    if current_status in allowed_statuses:
        client.call_operation(operation_id, order_path, **options)
        assert shop_data.read_stock(product) == stock_before + (4 if restores_stock else 0)
    else:
        client.expect_problem(409, "invalid_state", operation_id, order_path, **options)
        assert customer_client.call_operation("getMyOrder", order_path)["status"] == current_status
        assert shop_data.read_stock(product) == stock_before


def test_repeated_requests_run_once(shop_data, customer_client):
    product = shop_data.create_product(stock_quantity=5)
    customer_client.call_operation("addMyCartItem", body={"product_id": product["id"]})
    header_map = {"Idempotency-Key": str(uuid.uuid4())}
    order = customer_client.call_operation("placeOrder", expect=201, body=ORDER_BODY, headers=header_map)
    assert customer_client.call_operation("placeOrder", expect=200, body=ORDER_BODY, headers=header_map) == order
    assert shop_data.read_stock(product) == 4

    pay_options = {"body": {"payment_method": "fake_card"}, "headers": {"Idempotency-Key": str(uuid.uuid4())}}
    paid_order = customer_client.call_operation("payMyOrder", {"order_id": order["id"]}, **pay_options)
    assert customer_client.call_operation("payMyOrder", {"order_id": order["id"]}, **pay_options) == paid_order


def test_failed_payment_can_be_tried_again(shop_data, customer_client):
    order_path = {"order_id": shop_data.place_order(customer_client, shop_data.create_product())["id"]}
    customer_client.expect_problem(422, "payment_failed", "payMyOrder", order_path, body={"payment_method": "fake_card", "test_outcome": "failed"})
    assert customer_client.call_operation("getMyOrder", order_path)["status"] == "pending_payment"
    assert customer_client.call_operation("payMyOrder", order_path, body={"payment_method": "fake_card"})["status"] == "paid"


def test_a_full_stock_does_not_stop_a_cancellation(shop_data, admin_client, customer_client):
    product = shop_data.create_product()
    order = shop_data.place_order(customer_client, product, quantity=2)
    largest_stock = 2**31 - 1
    admin_client.call_operation("adminUpdateProduct", {"product_id": product["id"]}, body={"stock_quantity": largest_stock})
    customer_client.call_operation("cancelMyOrder", {"order_id": order["id"]})
    assert shop_data.read_stock(product) == largest_stock


def test_customers_never_reach_each_other(shop_data, customer_client):
    product = shop_data.create_product()
    order = shop_data.place_order(customer_client, product)
    cart = customer_client.call_operation("addMyCartItem", body={"product_id": product["id"]})
    other_client = shop_data.register_customer()

    order_path = {"order_id": order["id"]}
    item_path = {"cart_item_id": cart["items"][0]["id"]}
    other_client.expect_problem(404, "not_found", "getMyOrder", order_path)
    other_client.expect_problem(404, "not_found", "payMyOrder", order_path, body={"payment_method": "fake_card"})
    other_client.expect_problem(404, "not_found", "cancelMyOrder", order_path)
    other_client.expect_problem(404, "not_found", "updateMyCartItem", item_path, body={"quantity": 2})
    other_client.expect_problem(404, "not_found", "removeMyCartItem", item_path)
    other_client.expect_problem(404, "not_found", "getMyOrder", {"order_id": UNKNOWN_ID})
    assert other_client.call_operation("listMyOrders")["items"] == []
    assert customer_client.call_operation("getMyCart") == cart
