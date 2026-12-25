"""The change log: every changing operation of the admin area leaves exactly one record."""

import pytest

from support.shop_contract import ShopContract
from support.shop_data import CUSTOMER_PASSWORD, enter_password, make_unique_text
from support.time_codes import make_time_code

# Entering the password or asking for a new secret changes nothing yet.
OPERATIONS_WITHOUT_RECORD = {"adminStartSession", "adminStartTwoFactorSetup", "adminConfirmPassword"}
CHANGING_OPERATIONS = {
    operation.operation_id for operation in ShopContract().operation_map.values() if operation.is_admin_area and operation.http_method != "GET"
}


@pytest.fixture(scope="module")
def new_admin(shop_contract, shop_data):
    """An admin of these tests only, so that the records of other tests do not matter."""
    admin_user = shop_data.register_admin().user
    return enter_password(shop_contract, admin_user["email"], CUSTOMER_PASSWORD)


def test_every_change_has_one_record(shop_contract, shop_data, admin_client, new_admin):
    recorded_operations = set()

    def list_actions() -> list[str]:
        page = admin_client.call_operation("adminListChanges", query={"filter[admin_id]": new_admin.user["id"], "limit": 100})
        return [item["action"] for item in page["items"]]

    def call(operation_id, action_name, path_values=None, *, client=new_admin, **options):
        record_count = len(list_actions())
        answer = client.call_operation(operation_id, path_values, **options)
        action_items = list_actions()
        assert len(action_items) == record_count + 1, f"{operation_id} left {len(action_items) - record_count} records"
        assert action_items[0] == action_name
        recorded_operations.add(operation_id)
        return answer

    secret_text = shop_data.start_second_step(new_admin)
    confirmation = call("adminConfirmTwoFactorSetup", "admin.second_step_set_up", body={"code": make_time_code(secret_text)})
    second_session, third_session = (enter_password(shop_contract, new_admin.user["email"], CUSTOMER_PASSWORD) for _ in range(2))
    call("adminVerifyTwoFactorCode", "admin.signed_in", client=second_session, body={"code": make_time_code(secret_text, 1)})
    call("adminUseRecoveryCode", "admin.recovery_code_used", client=third_session, body={"recovery_code": confirmation["recovery_codes"][0]})
    call("adminEndSession", "admin.signed_out", client=third_session, expect=204)

    category = call("adminCreateCategory", "category.created", expect=201, body={"slug": make_unique_text("log"), "name": {"vi": "Nhật ký"}})
    category_path = {"category_id": category["id"]}
    call("adminUpdateCategory", "category.updated", category_path, body={"position": 5})
    call("adminDeleteCategory", "category.deleted", category_path, expect=204)

    product_body = {
        "category_id": shop_data.create_category()["id"], "sku": make_unique_text("LOG"), "stock_quantity": 9,
        "listings": [{"market_code": "vn", "name": "Sách", "price": 1}],
    }  # fmt: skip
    product = call("adminCreateProduct", "product.created", expect=201, body=product_body)
    product_path = {"product_id": product["id"]}
    call("adminUpdateProduct", "product.updated", product_path, body={"stock_quantity": 8})
    call("adminSaveListing", "product.updated", {**product_path, "market_code": "vn"}, body={"name": "Sách", "price": 2})
    call("adminSaveListing", "product.updated", {**product_path, "market_code": "intl"}, body={"name": "Book", "price": 3})
    call("adminRemoveListing", "product.updated", {**product_path, "market_code": "intl"}, expect=204)

    user_path = {"user_id": shop_data.register_customer().user["id"]}
    call("adminBlockUser", "user.blocked", user_path, body={"reason": "Test"})
    call("adminUnblockUser", "user.unblocked", user_path)
    call("adminSetUserRoles", "user.roles_changed", user_path, body={"roles": ["admin"]})
    call("adminCreateSetupCode", "user.setup_code_created", user_path, expect=201)

    try:
        record_count = len(list_actions())
        shop_data.set_default_market("intl", client=new_admin)
        assert list_actions()[: len(list_actions()) - record_count] == ["market.updated"] * 2
        recorded_operations.add("adminUpdateMarket")
    finally:
        shop_data.set_default_market("vn")

    customer_client = shop_data.register_customer()
    first_order, second_order = (shop_data.place_order(customer_client, product) for _ in range(2))
    shop_data.move_order(customer_client, first_order, "paid")
    call("adminShipOrder", "order.shipped", {"order_id": first_order["id"]})
    call("adminDeliverOrder", "order.delivered", {"order_id": first_order["id"]})
    call("adminCancelOrder", "order.canceled", {"order_id": second_order["id"]})
    call("adminDeleteProduct", "product.deleted", product_path, expect=204)

    assert recorded_operations == CHANGING_OPERATIONS - OPERATIONS_WITHOUT_RECORD, "a new changing operation needs a step here"

    # The records of a deleted product are still there, with old and new values.
    changes = admin_client.call_operation("adminListChanges", query={"filter[target_id]": product["id"], "sort": "created_at"})["items"]
    price_changes = [item["changed_fields"].get("price.vn") for item in changes]
    assert price_changes == [{"old": None, "new": 1}, None, {"old": 1, "new": 2}, None, None, {"old": 2, "new": None}]
    assert [item["changed_fields"]["price.intl"] for item in changes[3:5]] == [{"old": None, "new": 3}, {"old": 3, "new": None}]


def test_nothing_changed_and_refused_changes_leave_no_record(admin_client, shop_data):
    product = shop_data.create_product(price=5)
    product_path = {"product_id": product["id"]}
    admin_client.call_operation("adminUpdateProduct", product_path, body={"stock_quantity": 10, "sku": product["sku"]})
    shop_data.save_listing(product, price=5)
    admin_client.expect_problem(422, "validation_failed", "adminUpdateProduct", product_path, body={"stock_quantity": -1})
    admin_client.expect_problem(422, "validation_failed", "adminSaveListing", {**product_path, "market_code": "vn"}, body={"name": "Loa", "price": -1})
    admin_client.expect_problem(409, "invalid_state", "adminDeleteCategory", {"category_id": product["category_id"]})
    for target_id, action_items in ((product["id"], ["product.created"]), (product["category_id"], ["category.created"])):
        page = admin_client.call_operation("adminListChanges", query={"filter[target_id]": target_id})
        assert [item["action"] for item in page["items"]] == action_items


def test_failed_sign_ins_are_recorded_without_the_password(anonymous_client, admin_client, shop_data):
    admin_user = shop_data.register_admin().user
    anonymous_client.expect_problem(401, "invalid_credentials", "adminStartSession", body={"login": admin_user["email"], "password": "not-my-password"})
    page = admin_client.call_operation("adminListChanges", query={"filter[admin_id]": admin_user["id"]})
    assert [(item["action"], item["changed_fields"]) for item in page["items"]] == [("admin.sign_in_failed", {})]
