"""Paging, sorting, filters and unknown parameters, the same on every list."""

import re

import pytest

from support.shop_contract import ShopContract
from support.shop_data import UNKNOWN_ID

CONTRACT = ShopContract()
LIST_OPERATIONS = [operation for operation in CONTRACT.operation_map.values() if "cursor" in CONTRACT.list_query_parameters(operation)]
PAGE_SIZE = 7
MAX_PAGE_COUNT = 300


def list_sort_fields(operation) -> list[str]:
    return re.match(r"\^-\?\(([^)]+)\)", CONTRACT.list_query_parameters(operation)["sort"]["pattern"]).group(1).split("|")


SORT_CASES = [pytest.param(operation, field, id=f"{operation.operation_id}-{field}") for operation in LIST_OPERATIONS for field in list_sort_fields(operation)]
EACH_LIST = pytest.mark.parametrize("operation", LIST_OPERATIONS, ids=lambda operation: operation.operation_id)


@pytest.fixture(scope="module")
def buyer_client(shop_data):
    """A customer with more orders than fit on one page."""
    buyer_client = shop_data.register_customer()
    product = shop_data.create_product(stock_quantity=1000)
    for order_number in range(PAGE_SIZE + 2):
        shop_data.place_order(buyer_client, product, quantity=order_number % 3 + 1)
    return buyer_client


@pytest.fixture(scope="module")
def base_queries(admin_client, shop_data) -> dict[str, dict]:
    """The change log grows with every admin request of the suite, so its tests look at one product's records."""
    product = shop_data.create_product()
    for price in range(1, PAGE_SIZE + 2):
        shop_data.save_listing(product, price=price)
    # Enough users for some pages.
    for _ in range(PAGE_SIZE):
        shop_data.register_customer()
    return {"adminListChanges": {"filter[target_id]": product["id"]}, "adminListProducts": {"market": "vn"}, "adminListOrders": {"market": "vn"}}


@pytest.fixture
def call_list(anonymous_client, admin_client, buyer_client, base_queries, operation):
    client = admin_client if operation.needs_admin else buyer_client if operation.needs_token else anonymous_client
    base_query = base_queries.get(operation.operation_id, {})
    return lambda query=None, **options: client.call_operation(operation.operation_id, query={**base_query, **(query or {})}, **options)


def read_every_page(call_list, query=None) -> list[dict]:
    collected_items = []
    page_query = {"limit": PAGE_SIZE, **(query or {})}
    for _ in range(MAX_PAGE_COUNT):
        page = call_list(page_query)
        collected_items += page["items"]
        assert page["has_more"] == (page["next_cursor"] is not None)
        if not page["has_more"]:
            return collected_items
        assert len(page["items"]) == PAGE_SIZE
        page_query["cursor"] = page["next_cursor"]
    raise AssertionError(f"the list did not end after {MAX_PAGE_COUNT} pages")


@EACH_LIST
def test_pages_hold_every_row_once(call_list, operation):
    listed_ids = [item["id"] for item in read_every_page(call_list)]
    assert len(listed_ids) == len(set(listed_ids)) >= 6
    assert [item["id"] for item in call_list({"limit": 100})["items"]] == listed_ids[:100]
    assert [item["id"] for item in call_list()["items"]] == listed_ids[:20]


def read_sort_value(item: dict, sort_field: str):
    """Admins see the prices of every market. The lists here are asked for Vietnam; without a price there, a product comes first."""
    if "listings" in item and sort_field == "price":
        return next((listing["price"] for listing in item["listings"] if listing["market_code"] == "vn"), -1)
    return item[sort_field]


@pytest.mark.parametrize(("operation", "sort_field"), SORT_CASES)
def test_sorting(call_list, operation, sort_field):
    ascending_items = read_every_page(call_list, {"sort": sort_field})
    descending_items = read_every_page(call_list, {"sort": f"-{sort_field}"})
    assert {item["id"] for item in ascending_items} == {item["id"] for item in descending_items}

    # Names follow the database's language rules, which Python does not know.
    if not sort_field.endswith("name"):
        ascending_values = [read_sort_value(item, sort_field) for item in ascending_items]
        assert ascending_values == sorted(ascending_values)
        assert [read_sort_value(item, sort_field) for item in descending_items] == ascending_values[::-1]


@EACH_LIST
@pytest.mark.parametrize(
    ("query", "field_errors"),
    [
        ({"limit": 0}, {"limit": "invalid_value"}),
        ({"limit": 101}, {"limit": "invalid_value"}),
        ({"limit": "many"}, {"limit": "invalid_value"}),
        ({"sort": "colour"}, {"sort": "not_sortable"}),
        ({"filter[colour]": "red"}, {"filter[colour]": "not_filterable"}),
        ({"colour": "red"}, {"colour": "invalid_value"}),
    ],
    ids=lambda value: next(iter(value)) if isinstance(value, dict) else None,
)
def test_wrong_parameters_are_refused(call_list, operation, query, field_errors):
    problem = call_list(query, expect=400)
    assert problem["code"] == "bad_request"
    assert {item["field"]: item["code"] for item in problem["errors"]} == field_errors


@EACH_LIST
def test_unknown_relations_are_refused(call_list, operation):
    has_relations = "include" in CONTRACT.list_query_parameters(operation)
    problem = call_list({"include": "colour"}, expect=400)
    assert [(item["field"], item["code"]) for item in problem["errors"]] == [("include", "not_includable" if has_relations else "invalid_value")]


@EACH_LIST
def test_cursors_belong_to_one_query(call_list, operation):
    next_cursor = call_list({"limit": 1})["next_cursor"]
    for query in ({"cursor": "changed"}, {"cursor": next_cursor[:-2]}, {"cursor": next_cursor, "sort": "created_at"}):
        assert call_list({"limit": 1, **query}, expect=400)["code"] == "invalid_cursor"


@EACH_LIST
def test_total_count_only_on_request(call_list, operation):
    assert "total_count" not in call_list()
    if "include_total" in CONTRACT.list_query_parameters(operation):
        assert call_list({"include_total": "true", "limit": 1})["total_count"] == len(read_every_page(call_list))


def test_product_filters(anonymous_client, shop_data):
    category_id = shop_data.create_category()["id"]
    products = [shop_data.create_product(category_id=category_id, price=price) for price in (100, 200, 300)]
    hidden_product = shop_data.create_product(category_id=category_id, is_active=False)

    def list_prices(**query):
        page = anonymous_client.call_operation("listProducts", query={"filter[category_id]": category_id, "sort": "price", **query})
        return [item["price"] for item in page["items"]]

    assert list_prices() == [100, 200, 300]
    assert list_prices(**{"filter[price][gte]": 200}) == [200, 300]
    assert list_prices(**{"filter[price][gte]": 101, "filter[price][lte]": 299}) == [200]
    assert list_prices(q=products[0]["sku"].lower()) == [100]
    assert list_prices(q=hidden_product["sku"]) == []
    assert anonymous_client.call_operation("listProducts", query={"filter[category_id]": UNKNOWN_ID})["items"] == []


def test_admin_product_filters(admin_client, shop_data):
    category_id = shop_data.create_category()["id"]
    home_product, hidden_product, abroad_product = (shop_data.create_product(category_id=category_id, price=price) for price in (300, 200, 100))
    shop_data.save_listing(hidden_product, "intl", name="Hidden", price=1, is_active=False)
    shop_data.save_listing(abroad_product, "intl", name="Abroad", price=1999)

    def list_ids(**query):
        return [item["id"] for item in admin_client.call_operation("adminListProducts", query={"filter[category_id]": category_id, **query})["items"]]

    assert list_ids(market="vn", sort="price") == [abroad_product["id"], hidden_product["id"], home_product["id"]]
    assert list_ids(market="intl", sort="-price") == [abroad_product["id"], hidden_product["id"], home_product["id"]]
    assert list_ids(market="intl", **{"filter[is_offered]": "true"}) == [abroad_product["id"]]
    assert set(list_ids(market="intl", **{"filter[is_offered]": "false"})) == {home_product["id"], hidden_product["id"]}
    assert list_ids(q="abroad") == [abroad_product["id"]]


@pytest.mark.parametrize(
    ("query", "error_code"),
    [({"sort": "price"}, "required"), ({"sort": "-name"}, "required"), ({"filter[is_offered]": "true"}, "required"), ({"market": "fr"}, "invalid_value")],
)
def test_prices_need_a_market(admin_client, query, error_code):
    problem = admin_client.expect_problem(400, "bad_request", "adminListProducts", query=query)
    assert [(error["field"], error["code"]) for error in problem["errors"]] == [("market", error_code)]


def test_user_filters(admin_client, shop_data, customer_client):
    user = customer_client.user
    customer_client.call_operation("updateMe", body={"first_name": "Ánh", "last_name": "Đặng", "phone": "+84987654321", "phone_country_code": "VN"})

    def is_found(**query) -> bool:
        items = admin_client.call_operation("adminListUsers", query={"limit": 100, **query})["items"]
        return user["id"] in [item["id"] for item in items]

    for search_text in (user["email"][3:], user["username"].upper(), "87654321", "Đặng Ánh", "dang anh", "anh dang"):
        assert is_found(q=search_text), search_text
    assert not is_found(q="nobody has this name")
    own_filter = {"q": user["email"]}
    assert is_found(**own_filter, **{"filter[role]": "admin,customer", "filter[is_blocked]": "false", "filter[created_at][gte]": user["created_at"]})
    assert not is_found(**own_filter, **{"filter[role]": "admin"})
    assert not is_found(**own_filter, **{"filter[is_blocked]": "true"})
    assert not is_found(**own_filter, **{"filter[created_at][gte]": "2999-01-01T00:00:00Z"})
    admin_client.expect_problem(400, "bad_request", "adminListUsers", query={"filter[role]": "owner"})


def test_admin_order_filters(admin_client, shop_data, customer_client):
    order = shop_data.place_order(customer_client, shop_data.create_product())
    own_filter = {"filter[user_id]": customer_client.user["id"]}

    def count_orders(**query):
        return len(admin_client.call_operation("adminListOrders", query=query)["items"])

    assert count_orders(**own_filter) == 1
    assert count_orders(**own_filter, **{"filter[status]": "paid,pending_payment"}) == 1
    assert count_orders(**own_filter, **{"filter[status]": "paid"}) == 0
    assert count_orders(**own_filter, **{"filter[created_at][gte]": order["created_at"], "filter[created_at][lte]": order["created_at"]}) == 1
    assert count_orders(**own_filter, **{"filter[created_at][gte]": "2999-01-01T00:00:00Z"}) == 0
    assert count_orders(q=customer_client.user["email"]) == 1
    admin_client.expect_problem(400, "bad_request", "adminListOrders", query={"filter[status]": "lost"})
