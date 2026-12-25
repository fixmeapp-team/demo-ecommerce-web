"""Schemathesis makes up requests from the contract, valid and invalid, and checks every answer.

The requests are the same in every run. Set FUZZ_SEED to another number to try others.
"""

import os

import pytest
import schemathesis
from hypothesis import HealthCheck, Phase, seed, settings
from schemathesis import checks
from schemathesis.core.failures import AcceptedNegativeData

from support.api_client import ADMIN_WEB_ORIGIN, BASE_URL, ApiClient
from support.shop_contract import CONTRACT_PATH
from support.shop_data import CUSTOMER_PASSWORD, ShopData, read_demo_account, enter_password

FUZZ_SEED = int(os.environ.get("FUZZ_SEED", "1"))
FUZZ_EXAMPLE_COUNT = int(os.environ.get("FUZZ_EXAMPLES", "20"))
FUZZ_SETTINGS = settings(
    max_examples=FUZZ_EXAMPLE_COUNT,
    deadline=None,
    database=None,
    phases=[Phase.explicit, Phase.generate],
    suppress_health_check=list(HealthCheck),
)
CONFORMANCE_CHECKS = [
    checks.not_a_server_error,
    checks.status_code_conformance,
    checks.content_type_conformance,
    checks.response_headers_conformance,
    checks.response_schema_conformance,
]
# Unknown fields in a body, and a PATCH without any field, which changes nothing.
# The session cookie is not missing: the tests add it to every request.
IGNORED_WRONG_DATA = (
    "object with unexpected properties", "Missing request body", "fewer properties than allowed by minProperties", "`admin_session` at cookie", "`admin_session` in cookie",
)  # fmt: skip
CHANGE_MARKET = "PATCH /v1/admin/markets/{market_code}"
api_schema = schemathesis.openapi.from_path(CONTRACT_PATH)
# Only the contract's own methods: PHP's development server answers 501 to newer
# ones, such as QUERY, before the backend sees the request.
api_schema.config.phases.coverage.unexpected_methods = set()


def has_trimmed_text(value) -> bool:
    """The contract trims text and reads empty text as null, which the schema cannot say."""
    if isinstance(value, dict):
        return any(has_trimmed_text(item) for item in value.values())
    return isinstance(value, str) and (value == "" or value != value.strip())


def reject_wrong_data(context, response, case):
    """Wrong data must be refused, except what backends may ignore (README.md) and text they trim."""
    try:
        return checks.negative_data_rejection(context, response, case)
    except AcceptedNegativeData as accepted_failure:
        is_ignored = any(ignored_text in str(accepted_failure.message) for ignored_text in IGNORED_WRONG_DATA)
        if is_ignored or has_trimmed_text(case.body):
            return None
        raise


class FuzzTargets:
    """Signs requests, and gives each operation its own rows to work on."""

    def __init__(self, shop_data: ShopData) -> None:
        self.shop_data = shop_data
        self.customer_client = shop_data.register_customer()
        self.admin_account = read_demo_account("admin")
        self.path_values_map: dict[str, dict[str, str]] = {}

    def repair_shop(self, case: schemathesis.Case) -> None:
        """The next requests expect the markets that every backend starts with."""
        if case.operation.label == CHANGE_MARKET:
            self.shop_data.reset_markets()

    def make_headers(self, case: schemathesis.Case) -> dict[str, str]:
        if case.operation.path == "/v1/auth/logout":
            # Signing out ends the token, so each request gets a new one.
            auth_token = ApiClient(self.shop_data.shop_contract).call_operation(
                "login", body={"login": self.customer_client.user["email"], "password": CUSTOMER_PASSWORD}
            )
            return {"Authorization": f"Bearer {auth_token['access_token']}"}
        if not case.operation.path.startswith("/v1/admin/"):
            return {"Authorization": self.customer_client.make_headers()["Authorization"]}
        client = self.shop_data.admin_client
        if case.operation.label in ("DELETE /v1/admin/session", "POST /v1/admin/session/confirm-password"):
            # The password alone starts a session that can be ended, by wrong passwords too.
            client = enter_password(self.shop_data.shop_contract, self.admin_account["email"], self.admin_account["password"])
        return {"Cookie": client.make_headers()["Cookie"], "Origin": ADMIN_WEB_ORIGIN}

    def find_path_values(self, case: schemathesis.Case) -> dict[str, str]:
        operation_label = case.operation.label
        if operation_label not in self.path_values_map:
            self.path_values_map[operation_label] = self.create_rows(operation_label)
        return self.path_values_map[operation_label]

    def create_rows(self, operation_label: str) -> dict[str, str]:
        if "{user_id}" in operation_label:
            self.shop_data.confirm_password()
            return {"user_id": self.shop_data.register_customer().user["id"]}
        if "{category_id}" in operation_label:
            return {"category_id": self.shop_data.create_category()["id"]}
        if operation_label == CHANGE_MARKET:
            return {"market_code": "intl"}
        product = self.shop_data.create_product(stock_quantity=1000)
        if "{market_code}" in operation_label:
            return {"product_id": product["id"], "market_code": "vn"}
        if "{product_id}" in operation_label:
            return {"product_id": product["id"]}
        if "{order_id}" in operation_label:
            return {"order_id": self.shop_data.place_order(self.customer_client, product)["id"]}
        cart = self.customer_client.call_operation("addMyCartItem", body={"product_id": product["id"]})
        return {"cart_item_id": next(item["id"] for item in cart["items"] if item["product_id"] == product["id"])}


@pytest.fixture(scope="module")
def fuzz_targets(shop_data) -> FuzzTargets:
    return FuzzTargets(shop_data)


@api_schema.parametrize()
@seed(FUZZ_SEED)
@FUZZ_SETTINGS
def test_any_request(case, fuzz_targets):
    case.call_and_validate(
        base_url=BASE_URL,
        headers=fuzz_targets.make_headers(case),
        checks=[*CONFORMANCE_CHECKS, reject_wrong_data],
    )
    fuzz_targets.repair_shop(case)


@api_schema.include(path_regex=r"\{").parametrize()
@seed(FUZZ_SEED)
@FUZZ_SETTINGS
def test_any_request_to_an_existing_row(case, fuzz_targets):
    case.path_parameters = dict(fuzz_targets.find_path_values(case))
    case.call_and_validate(base_url=BASE_URL, headers=fuzz_targets.make_headers(case), checks=CONFORMANCE_CHECKS)
    fuzz_targets.repair_shop(case)
