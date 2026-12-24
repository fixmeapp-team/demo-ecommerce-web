"""The default language of the shop, which admins can change."""

from concurrent.futures import ThreadPoolExecutor

import pytest

from support.shop_data import make_unique_text


@pytest.fixture
def default_language(shop_data):
    """Changes the default for one test."""
    yield shop_data.set_default_language
    shop_data.set_default_language("vi")


def test_the_shop_follows_the_default_language(anonymous_client, admin_client, shop_data, default_language):
    category = shop_data.create_category()
    default_language("en")
    languages = anonymous_client.call_operation("listLanguages")["items"]
    assert [(language["code"], language["is_default"]) for language in languages] == [("en", True), ("vi", False)]
    english_problem = anonymous_client.expect_problem(401, "unauthenticated", "getMe", language="en")
    assert anonymous_client.expect_problem(401, "unauthenticated", "getMe", language="fr") == english_problem

    product_body = {"category_id": category["id"], "sku": make_unique_text("SET"), "price": 1, "currency": "VND", "stock_quantity": 1}
    admin_client.expect_problem(
        422, "validation_failed", "adminCreateProduct",
        body={**product_body, "name": {"vi": "Loa"}}, field_errors={"name": "missing_default_language"},
    )  # fmt: skip
    assert shop_data.create_product(**product_body, name={"en": "Speaker"})["name"] == {"en": "Speaker"}


def test_missing_names_stop_the_change(admin_client, shop_data):
    category = shop_data.create_category()
    product = shop_data.create_product(name={"vi": "Loa"}, category_id=category["id"])
    hidden_product = shop_data.create_product(name={"vi": "Ẩn"}, category_id=category["id"], is_active=False)
    problem = admin_client.expect_problem(409, "names_missing", "adminUpdateSettings", body={"default_language": "en"})
    product_error = next(error for error in problem["errors"] if error["field"] == "products")
    missing_query = {"filter[missing_language]": "en", "filter[category_id]": category["id"]}
    missing_ids = {item["id"] for item in admin_client.call_operation("adminListProducts", query=missing_query)["items"]}
    assert product_error["code"] == "missing_name"
    assert missing_ids == {product["id"], hidden_product["id"]}
    active_count = admin_client.call_operation(
        "adminListProducts", query={"filter[missing_language]": "en", "filter[is_active]": "true", "include_total": "true"}
    )["total_count"]
    assert str(active_count) in product_error["message"]
    assert admin_client.call_operation("adminGetSettings")["default_language"] == "vi"


def test_a_hidden_product_does_not_stop_it_but_stays_hidden(admin_client, shop_data):
    shop_data.set_default_language("en")
    shop_data.set_default_language("vi")
    hidden_product = shop_data.create_product(name={"vi": "Ẩn"}, is_active=False)
    try:
        admin_client.call_operation("adminUpdateSettings", body={"default_language": "en"})
        admin_client.expect_problem(
            422, "validation_failed", "adminUpdateProduct", {"product_id": hidden_product["id"]},
            body={"is_active": True}, field_errors={"name": "missing_default_language"},
        )  # fmt: skip
    finally:
        shop_data.set_default_language("vi")


def test_other_languages_are_refused(admin_client):
    admin_client.expect_problem(
        422, "validation_failed", "adminUpdateSettings", body={"default_language": "fr"}, field_errors={"default_language": "not_supported"}
    )


def test_no_name_slips_in_while_the_language_changes(shop_contract, admin_client, shop_data, default_language):
    category = shop_data.create_category()
    for round_number in range(5):
        default_language("en")
        shop_data.set_default_language("vi")
        body = {
            "category_id": category["id"], "sku": make_unique_text("RACE"), "name": {"vi": f"Loa {round_number}"}, "price": 1, "currency": "VND",
            "stock_quantity": 1,
        }  # fmt: skip
        with ThreadPoolExecutor(2) as executor:
            created = executor.submit(admin_client.send_request, "adminCreateProduct", body=body)
            changed = executor.submit(admin_client.send_request, "adminUpdateSettings", body={"default_language": "en"})
        status_codes = (created.result().status_code, changed.result().status_code)
        assert status_codes in {(201, 409), (422, 200)}
        if created.result().status_code == 201:
            shop_data.product_ids.append(created.result().json()["id"])
