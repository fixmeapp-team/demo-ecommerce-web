import os
import time
from collections.abc import Iterator

import pytest
import requests

from support.api_client import BASE_URL, ApiClient
from support.shop_contract import ShopContract
from support.shop_data import ShopData, read_demo_account

STARTUP_WAIT_SECONDS = float(os.environ.get("STARTUP_WAIT_SECONDS", "5"))


def pytest_sessionstart(session: pytest.Session) -> None:
    """One clear message instead of hundreds of connection errors."""
    if session.config.option.collectonly:
        return

    stop_time = time.monotonic() + STARTUP_WAIT_SECONDS
    while True:
        try:
            health_response = requests.get(f"{BASE_URL}/v1/health", timeout=3)
            if health_response.status_code == 200:
                return
            last_problem = f"GET /v1/health answered {health_response.status_code}"
        except requests.RequestException as request_error:
            last_problem = type(request_error).__name__
        if time.monotonic() >= stop_time:
            pytest.exit(f"backend not reachable at {BASE_URL} ({last_problem}). Is it running and healthy?", returncode=3)
        time.sleep(0.5)


@pytest.fixture(scope="session")
def shop_contract() -> ShopContract:
    return ShopContract()


@pytest.fixture(scope="session")
def anonymous_client(shop_contract: ShopContract) -> ApiClient:
    return ApiClient(shop_contract)


@pytest.fixture(scope="session")
def admin_client(shop_contract: ShopContract, anonymous_client: ApiClient) -> ApiClient:
    admin_account = read_demo_account("admin")
    login_response = anonymous_client.send_request("login", body={"login": admin_account["email"], "password": admin_account["password"]})
    if login_response.status_code != 200:
        pytest.exit("The demo admin cannot sign in. Seed the demo data first (./dev fresh).", returncode=3)
    auth_token = login_response.json()
    return ApiClient(shop_contract, auth_token["access_token"], auth_token["user"])


@pytest.fixture(scope="session")
def shop_data(shop_contract: ShopContract, admin_client: ApiClient) -> Iterator[ShopData]:
    shop_data = ShopData(shop_contract, admin_client)
    yield shop_data
    shop_data.delete_created()


@pytest.fixture
def customer_client(shop_data: ShopData) -> ApiClient:
    """A new customer for each test, with an empty cart and no orders."""
    return shop_data.register_customer()
