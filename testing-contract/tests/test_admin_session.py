"""The session of the admin area: its cookie, who may use it, and what it does not open."""

import base64
import hashlib
import os
import re
from concurrent.futures import ThreadPoolExecutor

import pytest
import requests
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

from support.api_client import ADMIN_COOKIE_NAME, ADMIN_WEB_ORIGIN, BASE_URL, REQUEST_TIMEOUT_SECONDS, ApiClient
from support.shop_data import CUSTOMER_PASSWORD, UNKNOWN_ID, enter_password, make_unique_text, read_demo_account
from support.shop_database import open_connection
from support.time_codes import make_time_code

FOREIGN_ORIGINS = ["https://evil.example", "http://localhost:5173", "null", ""]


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
def test_other_pages_change_nothing(admin_client, page_origin):
    category_slug = make_unique_text("forged")
    category_body = {"slug": category_slug, "name": {"vi": "Giả"}}
    admin_client.expect_problem(403, "forbidden", "adminCreateCategory", body=category_body, headers={"Origin": page_origin})
    admin_client.expect_problem(403, "forbidden", "adminStartSession", body=make_login_body(), headers={"Origin": page_origin})
    assert admin_client.call_operation("adminListCategories", query={"q": category_slug})["items"] == []


def test_a_session_is_not_a_token(shop_contract, admin_client):
    token_client = ApiClient(shop_contract, admin_client.session_cookie)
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


def set_up_second_step(shop_contract, shop_data) -> tuple[ApiClient, str, list[str]]:
    """A new admin with an authenticator app: a session that waits for a code, the secret and the recovery codes."""
    new_admin = shop_data.register_admin()
    first_session = enter_password(shop_contract, new_admin.user["email"], CUSTOMER_PASSWORD)
    secret_text = shop_data.start_second_step(first_session)
    confirmation = first_session.call_operation("adminConfirmTwoFactorSetup", body={"code": make_time_code(secret_text)})
    return enter_password(shop_contract, new_admin.user["email"], CUSTOMER_PASSWORD), secret_text, confirmation["recovery_codes"]


def test_the_password_alone_opens_nothing(shop_contract):
    waiting_session = enter_password(shop_contract, *make_login_body().values())
    assert waiting_session.call_operation("adminGetSession")["next_step"] == "two_factor_code"
    for operation in shop_contract.operation_map.values():
        if operation.is_admin_area and not operation.url_template.startswith("/v1/admin/session"):
            path_values = dict.fromkeys(re.findall(r"{(\w+)}", operation.url_template), UNKNOWN_ID)
            body_options = {"body": {}} if "requestBody" in operation.raw_definition else {}
            waiting_session.expect_problem(403, "second_step_required", operation.operation_id, path_values, **body_options)
    # Nor does it replace the authenticator app.
    waiting_session.expect_problem(409, "invalid_state", "adminStartTwoFactorSetup", body={"setup_code": "any"})


def test_a_new_admin_needs_the_setup_code(shop_contract, shop_data):
    session = enter_password(shop_contract, shop_data.register_admin().user["email"], CUSTOMER_PASSWORD)

    def refuse_code(setup_code: str) -> None:
        body = {"setup_code": setup_code}
        session.expect_problem(422, "validation_failed", "adminStartTwoFactorSetup", body=body, field_errors={"setup_code": "invalid_code"})

    refuse_code("aaaa-bbbb-cccc-dddd")
    first_code, second_code = (shop_data.create_setup_code(session.user["id"]) for _ in range(2))
    refuse_code(first_code)
    secret_text = session.call_operation("adminStartTwoFactorSetup", body={"setup_code": second_code})["secret"]
    with open_connection() as connection, connection.cursor() as cursor:
        cursor.execute("select code_hash from admin_setup_codes where user_id = %s", (session.user["id"],))
        assert cursor.fetchone()[0] == hashlib.sha256(second_code.replace("-", "").encode()).hexdigest()
    session.call_operation("adminConfirmTwoFactorSetup", body={"code": make_time_code(secret_text)})
    shop_data.admin_client.expect_problem(409, "invalid_state", "adminCreateSetupCode", {"user_id": session.user["id"]})


def test_a_code_sent_twice_at_once_works_once(shop_contract, shop_data):
    first_session, secret_text, _ = set_up_second_step(shop_contract, shop_data)
    second_session = enter_password(shop_contract, first_session.user["email"], CUSTOMER_PASSWORD)
    code_body = {"code": make_time_code(secret_text, 1)}
    with ThreadPoolExecutor(2) as executor:
        responses = executor.map(lambda session: session.send_request("adminVerifyTwoFactorCode", body=code_body), (first_session, second_session))
        assert sorted(response.status_code for response in responses) == [200, 422]


def test_guessing_ends_the_session(shop_contract, shop_data):
    waiting_session, secret_text, recovery_codes = set_up_second_step(shop_contract, shop_data)
    wrong_body = {"code": make_time_code(secret_text, 9)}
    for _ in range(4):
        waiting_session.expect_problem(422, "validation_failed", "adminVerifyTwoFactorCode", body=wrong_body, field_errors={"code": "invalid_code"})
    waiting_session.expect_problem(
        422, "validation_failed", "adminUseRecoveryCode", body={"recovery_code": "wrong"}, field_errors={"recovery_code": "invalid_code"}
    )
    response = waiting_session.send_request("adminUseRecoveryCode", body={"recovery_code": recovery_codes[0]})
    assert (response.status_code, response.json()["code"]) == (429, "rate_limited")
    waiting_session.expect_problem(401, "unauthenticated", "adminGetSession")


def test_other_backends_can_read_the_secret(shop_contract, shop_data):
    """contracts/database.md, rules 10 and 11."""
    waiting_session, secret_text, recovery_codes = set_up_second_step(shop_contract, shop_data)
    user_id = waiting_session.user["id"]
    with open_connection() as connection, connection.cursor() as cursor:
        cursor.execute("select encrypted_secret from two_factor_secrets where user_id = %s", (user_id,))
        stored_text = cursor.fetchone()[0]
        cursor.execute("select code_hash from recovery_codes where user_id = %s", (user_id,))
        code_hashes = {code_hash for (code_hash,) in cursor.fetchall()}

    stored_bytes = base64.b64decode(stored_text)
    raw_secret = AESGCM(base64.b64decode(os.environ["TWO_FACTOR_KEY"])).decrypt(stored_bytes[:12], stored_bytes[12:], user_id.encode())
    assert raw_secret == base64.b32decode(secret_text)
    assert code_hashes == {hashlib.sha256(code.replace("-", "").encode()).hexdigest() for code in recovery_codes}
