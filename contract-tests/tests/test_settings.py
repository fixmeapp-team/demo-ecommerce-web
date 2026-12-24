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
    default_language("en")
    languages = anonymous_client.call_operation("listLanguages")["items"]
    assert [(language["code"], language["is_default"]) for language in languages] == [("en", True), ("vi", False)]
    english_problem = anonymous_client.expect_problem(401, "unauthenticated", "getMe", language="en")
    assert anonymous_client.expect_problem(401, "unauthenticated", "getMe", language="fr") == english_problem

    category_body = {"slug": make_unique_text("set"), "name": {"vi": "Loa"}}
    admin_client.expect_problem(422, "validation_failed", "adminCreateCategory", body=category_body, field_errors={"name": "missing_default_language"})
    assert shop_data.create_category(name={"en": "Speakers"})["name"] == {"en": "Speakers"}


def test_missing_names_stop_the_change(admin_client, shop_data):
    category = shop_data.create_category(name={"vi": "Loa"})
    problem = admin_client.expect_problem(409, "names_missing", "adminUpdateSettings", body={"default_language": "en"})
    missing_page = admin_client.call_operation("adminListCategories", query={"filter[missing_language]": "en", "include_total": "true", "limit": 100})
    assert category["id"] in {item["id"] for item in missing_page["items"]}
    assert [(error["field"], error["code"]) for error in problem["errors"]] == [("categories", "missing_name")]
    assert str(missing_page["total_count"]) in problem["errors"][0]["message"]
    assert admin_client.call_operation("adminGetSettings")["default_language"] == "vi"


def test_other_languages_are_refused(admin_client):
    admin_client.expect_problem(
        422, "validation_failed", "adminUpdateSettings", body={"default_language": "fr"}, field_errors={"default_language": "not_supported"}
    )


def test_no_name_slips_in_while_the_language_changes(shop_contract, admin_client, shop_data, default_language):
    for round_number in range(5):
        default_language("en")
        shop_data.set_default_language("vi")
        body = {"slug": make_unique_text("race"), "name": {"vi": f"Loa {round_number}"}}
        with ThreadPoolExecutor(2) as executor:
            created = executor.submit(admin_client.send_request, "adminCreateCategory", body=body)
            changed = executor.submit(admin_client.send_request, "adminUpdateSettings", body={"default_language": "en"})
        status_codes = (created.result().status_code, changed.result().status_code)
        assert status_codes in {(201, 409), (422, 200)}
        if created.result().status_code == 201:
            shop_data.category_ids.append(created.result().json()["id"])
