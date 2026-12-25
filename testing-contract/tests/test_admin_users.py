"""Blocking users and changing roles, and what may never happen: a shop without an admin."""

import pytest

from support.shop_data import CUSTOMER_PASSWORD, UNKNOWN_ID, enter_password
from support.shop_database import open_connection
from tests.test_concurrency import run_together


def sign_in(client, password: str = CUSTOMER_PASSWORD) -> dict:
    return {"login": client.user["email"], "password": password}


def test_a_blocked_user_is_out_and_their_orders_go_on(shop_data, anonymous_client, admin_client, customer_client):
    order = shop_data.place_order(customer_client, shop_data.create_product())
    shop_data.move_order(customer_client, order, "paid")
    shop_data.block_user(customer_client.user["id"])

    customer_client.expect_problem(401, "unauthenticated", "getMe")
    anonymous_client.expect_problem(401, "invalid_credentials", "login", body=sign_in(customer_client, "wrong-password"))
    for operation_id in ("login", "adminStartSession"):
        anonymous_client.expect_problem(403, "account_blocked", operation_id, body=sign_in(customer_client))
    assert admin_client.call_operation("adminShipOrder", {"order_id": order["id"]})["status"] == "shipped"

    admin_client.call_operation("adminUnblockUser", {"user_id": customer_client.user["id"]})
    anonymous_client.call_operation("login", body=sign_in(customer_client))


def test_a_blocked_admin_loses_the_running_session(shop_data):
    new_admin = shop_data.start_new_admin_session()
    shop_data.block_user(new_admin.user["id"])
    new_admin.expect_problem(401, "unauthenticated", "adminListUsers")


def test_repeated_steps_are_refused(shop_data, admin_client, customer_client):
    user_path = {"user_id": customer_client.user["id"]}
    shop_data.confirm_password()
    admin_client.expect_problem(409, "invalid_state", "adminUnblockUser", user_path)
    admin_client.call_operation("adminBlockUser", user_path, body={"reason": "Test"})
    admin_client.expect_problem(409, "invalid_state", "adminBlockUser", user_path, body={"reason": "Test"})
    admin_client.expect_problem(404, "not_found", "adminGetUser", {"user_id": UNKNOWN_ID})


@pytest.mark.parametrize(
    ("operation_id", "body", "field_errors"),
    [
        ("adminBlockUser", {"reason": " "}, {"reason": "required"}),
        ("adminBlockUser", {"reason": "a" * 501}, {"reason": "too_long"}),
        ("adminSetUserRoles", {"roles": []}, {"roles": "required"}),
        ("adminSetUserRoles", {"roles": ["owner"]}, {"roles.0": "not_supported"}),
    ],
)
def test_user_change_fields(shop_data, admin_client, customer_client, operation_id, body, field_errors):
    shop_data.confirm_password()
    admin_client.expect_problem(422, "validation_failed", operation_id, {"user_id": customer_client.user["id"]}, body=body, field_errors=field_errors)


def test_admins_cannot_lock_themselves_out(shop_data):
    new_admin = shop_data.start_new_admin_session()
    own_path = {"user_id": new_admin.user["id"]}
    new_admin.expect_problem(409, "invalid_state", "adminBlockUser", own_path, body={"reason": "Test"})
    new_admin.expect_problem(409, "invalid_state", "adminSetUserRoles", own_path, body={"roles": ["customer"]})


@pytest.mark.parametrize(
    ("operation_id", "body", "refused_status"),
    [("adminSetUserRoles", {"roles": ["customer"]}, 403), ("adminBlockUser", {"reason": "Test"}, 401)],
)
def test_two_admins_cannot_remove_each_other(shop_data, admin_client, operation_id, body, refused_status):
    admin_pair = [shop_data.start_new_admin_session() for _ in range(2)]
    responses = run_together(
        *[
            lambda acting=acting, other=other: acting.send_request(operation_id, {"user_id": other.user["id"]}, body=body)
            for acting, other in (admin_pair, admin_pair[::-1])
        ]
    )
    assert sorted(response.status_code for response in responses) == [200, refused_status]
    users = [admin_client.call_operation("adminGetUser", {"user_id": client.user["id"]}) for client in admin_pair]
    assert sorted("admin" in user["roles"] and user["blocked_at"] is None for user in users) == [False, True]


def test_a_new_admin_can_sign_in(shop_contract, shop_data, customer_client):
    shop_data.set_roles(customer_client.user["id"], ["customer", "admin"])
    session = enter_password(shop_contract, customer_client.user["email"], CUSTOMER_PASSWORD).call_operation("adminGetSession")
    assert session["next_step"] == "two_factor_setup"


def test_an_old_password_does_not_count(shop_data, customer_client):
    new_admin = shop_data.start_new_admin_session()
    with open_connection() as connection, connection.cursor() as cursor:
        cursor.execute(
            "update personal_access_tokens set password_confirmed_at = utc_timestamp() - interval 6 minute where name = 'admin' and tokenable_id = %s",
            (new_admin.user["id"],),
        )
    user_path = {"user_id": customer_client.user["id"]}
    for operation_id, options in (
        ("adminBlockUser", {"body": {"reason": "Test"}}),
        ("adminUnblockUser", {}),
        ("adminSetUserRoles", {"body": {"roles": ["admin"]}}),
    ):
        new_admin.expect_problem(403, "password_confirmation_required", operation_id, user_path, **options)
    new_admin.expect_problem(422, "validation_failed", "adminConfirmPassword", body={"password": "wrong-password"}, field_errors={"password": "wrong_password"})
    new_admin.call_operation("adminConfirmPassword", expect=204, body={"password": CUSTOMER_PASSWORD})
    new_admin.call_operation("adminBlockUser", user_path, body={"reason": "Test"})
