"""Who may call what: every operation as anonymous, customer and admin."""

import pytest

from support.api_client import ApiClient
from support.shop_contract import ShopContract
from support.shop_data import UNKNOWN_ID

OPERATIONS = ShopContract().operation_map.values()
PROTECTED_OPERATIONS = [operation for operation in OPERATIONS if operation.needs_token]
ID_VALUES = {"category_id": UNKNOWN_ID, "product_id": UNKNOWN_ID, "cart_item_id": UNKNOWN_ID, "order_id": UNKNOWN_ID}


def name_operation(operation) -> str:
    return operation.operation_id


@pytest.fixture(scope="module")
def plain_customer(shop_data) -> ApiClient:
    return shop_data.register_customer()


def make_options(operation) -> dict:
    """An empty body, so that a request that gets through changes nothing."""
    return {"body": {}} if "requestBody" in operation.raw_definition else {}


def test_admin_operations_are_protected():
    public_operations = {operation.operation_id for operation in OPERATIONS if operation.is_admin_area and not operation.needs_token}
    assert public_operations == {"adminStartSession"}


@pytest.mark.parametrize("operation", PROTECTED_OPERATIONS, ids=name_operation)
@pytest.mark.parametrize("access_token", [None, "1|not-a-real-token"], ids=["no token", "wrong token"])
def test_protected_operations_need_a_token(shop_contract, operation, access_token):
    ApiClient(shop_contract, access_token).expect_problem(401, "unauthenticated", operation.operation_id, ID_VALUES, **make_options(operation))


@pytest.mark.parametrize("operation", [operation for operation in PROTECTED_OPERATIONS if operation.needs_admin], ids=name_operation)
def test_customers_cannot_use_admin_operations(plain_customer, operation):
    plain_customer.expect_problem(403, "forbidden", operation.operation_id, ID_VALUES, **make_options(operation))


@pytest.mark.parametrize("operation", [operation for operation in PROTECTED_OPERATIONS if operation.operation_id not in ("logout", "adminEndSession")], ids=name_operation)
def test_the_right_role_gets_through(plain_customer, admin_client, operation):
    client = admin_client if operation.needs_admin else plain_customer
    assert client.send_request(operation.operation_id, ID_VALUES, **make_options(operation)).status_code not in (401, 403)


@pytest.mark.parametrize("operation", [operation for operation in OPERATIONS if not operation.needs_token], ids=name_operation)
def test_public_operations_need_no_token(anonymous_client, operation):
    problem_response = anonymous_client.send_request(operation.operation_id, ID_VALUES, **make_options(operation))
    assert problem_response.status_code not in (401, 403)


def test_sign_up_never_creates_an_admin(anonymous_client, customer_client):
    assert customer_client.user["roles"] == ["customer"]
    response = customer_client.send_request("updateMe", body={"first_name": "A", "roles": ["admin"]})
    assert response.status_code in (200, 422)
    assert customer_client.call_operation("getMe")["roles"] == ["customer"]
