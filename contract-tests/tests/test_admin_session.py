"""The session of the admin area: its cookie, who may use it, and what it does not open."""

import re

import pytest
import requests

from support.api_client import (
    ADMIN_COOKIE_NAME,
    ADMIN_WEB_ORIGIN,
    BASE_URL,
    REQUEST_TIMEOUT_SECONDS,
    ApiClient,
)
from support.shop_data import (
    CUSTOMER_PASSWORD,
    make_unique_text,
    read_demo_account,
    start_admin_session,
)

FOREIGN_ORIGINS = ["https://evil.example", "http://localhost:5173", "null", ""]


@pytest.fixture
def admin_session(shop_contract) -> ApiClient:
    admin_account = read_demo_account("admin")
    return start_admin_session(shop_contract, admin_account["email"], admin_account["password"])


def make_login_body() -> dict[str, str]:
    admin_account = read_demo_account("admin")
    return {"login": admin_account["email"], "password": admin_account["password"]}


def test_the_cookie_is_out_of_reach_of_scripts(anonymous_client):
    response = anonymous_client.send_request("adminStartSession", body=make_login_body())
    assert response.status_code == 201
    cookie_text = response.headers["Set-Cookie"]
    attributes = {part.strip().lower() for part in cookie_text.split(";")[1:]}
    assert {"httponly", "samesite=strict", "path=/v1/admin"} <= attributes
    assert not any(attribute.startswith("domain") for attribute in attributes)
    secret_text = re.split(r"\||%7C", cookie_text.split(";")[0], maxsplit=1)[1]
    assert secret_text not in response.text


def test_customers_get_the_same_answer_as_a_wrong_password(anonymous_client, customer_client):
    customer_body = {"login": customer_client.user["email"], "password": CUSTOMER_PASSWORD}
    wrong_body = {"login": customer_client.user["email"], "password": "wrong-password"}
    answers = [anonymous_client.expect_problem(401, "invalid_credentials", "adminStartSession", body=body) for body in (customer_body, wrong_body)]
    assert answers[0] == answers[1]


def test_failed_sign_ins_are_limited(anonymous_client):
    login_body = {"login": f"{make_unique_text('nobody')}@example.com", "password": "wrong-password"}
    status_items = [anonymous_client.send_request("adminStartSession", body=login_body).status_code for _ in range(6)]
    assert status_items == [401] * 5 + [429]


@pytest.mark.parametrize("page_origin", FOREIGN_ORIGINS)
def test_other_pages_change_nothing(admin_session, page_origin):
    category_slug = make_unique_text("forged")
    category_body = {"slug": category_slug, "name": {"vi": "Giả"}}
    admin_session.expect_problem(403, "forbidden", "adminCreateCategory", body=category_body, headers={"Origin": page_origin})
    admin_session.expect_problem(403, "forbidden", "adminStartSession", body=make_login_body(), headers={"Origin": page_origin})
    assert admin_session.call_operation("adminListCategories", query={"q": category_slug})["items"] == []


def test_a_session_is_not_a_token(shop_contract, admin_session):
    token_client = ApiClient(shop_contract, admin_session.session_cookie)
    for operation_id in ("getMe", "adminListProducts"):
        token_client.expect_problem(401, "unauthenticated", operation_id)


def test_a_token_is_not_a_session(shop_contract, anonymous_client, customer_client):
    admin_token = anonymous_client.call_operation("login", body=make_login_body())["access_token"]
    for access_token in (admin_token, customer_client.access_token):
        ApiClient(shop_contract, session_cookie=access_token).expect_problem(401, "unauthenticated", "adminListProducts")


@pytest.mark.parametrize(
    ("page_origin", "url_path", "is_allowed"),
    [(ADMIN_WEB_ORIGIN, "/v1/admin/products", True), (ADMIN_WEB_ORIGIN, "/v1/products", False), ("https://evil.example", "/v1/admin/products", False)],
)
def test_browsers_send_the_cookie_from_the_admin_app_only(page_origin, url_path, is_allowed):
    header_map = {"Origin": page_origin, "Access-Control-Request-Method": "GET", "Access-Control-Request-Headers": "accept-language"}
    response = requests.options(BASE_URL + url_path, headers=header_map, timeout=REQUEST_TIMEOUT_SECONDS)
    allowed_origin = response.headers.get("Access-Control-Allow-Origin")
    credentials_text = response.headers.get("Access-Control-Allow-Credentials")
    assert (allowed_origin == page_origin and credentials_text == "true") == is_allowed


def test_the_cookie_name_is_the_contract_one(shop_contract):
    assert shop_contract.raw_document["components"]["securitySchemes"]["adminSession"]["name"] == ADMIN_COOKIE_NAME
