"""Calls the backend by the contract's operationId, and checks every answer."""

import os
import time
from typing import Any

import requests

from support.shop_contract import ShopContract

ADMIN_WEB_ORIGIN = os.environ.get("ADMIN_WEB_ORIGIN", "http://localhost:5174")
ADMIN_COOKIE_NAME = "admin_session"
BASE_URL = os.environ.get("BASE_URL", "http://localhost:8001").rstrip("/")
REQUEST_TIMEOUT_SECONDS = 30
RATE_LIMIT_WAIT_COUNT = 2


class ApiClient:
    """One caller: anonymous, a customer with a token, or an admin with a session cookie."""

    def __init__(
        self, shop_contract: ShopContract, access_token: str | None = None, user: dict[str, Any] | None = None, *, session_cookie: str | None = None
    ) -> None:
        self.shop_contract = shop_contract
        self.access_token = access_token
        self.user = user
        self.session_cookie = session_cookie

    def make_headers(self, language: str = "en") -> dict[str, str]:
        header_map = {"Accept": "application/json", "Accept-Language": language}
        if self.access_token is not None:
            header_map["Authorization"] = f"Bearer {self.access_token}"
        if self.session_cookie is not None:
            header_map["Cookie"] = f"{ADMIN_COOKIE_NAME}={self.session_cookie}"
        return header_map

    def send_request(
        self,
        operation_id: str,
        path_values: dict[str, str] | None = None,
        *,
        body: Any = None,
        query: dict[str, Any] | None = None,
        headers: dict[str, str] | None = None,
        language: str = "en",
        raw_body: bytes | None = None,
    ) -> requests.Response:
        """Sends one request and checks the answer against the contract, whatever its status."""
        operation = self.shop_contract.operation_map[operation_id]
        header_map = {**self.make_headers(language), **(headers or {})}
        if operation.is_admin_area:
            header_map.setdefault("Origin", ADMIN_WEB_ORIGIN)
        if raw_body is not None:
            header_map.setdefault("Content-Type", "application/json")

        response = requests.request(
            operation.http_method,
            BASE_URL + operation.url_template.format(**(path_values or {})),
            json=body,
            data=raw_body,
            params=query,
            headers=header_map,
            timeout=REQUEST_TIMEOUT_SECONDS,
        )
        self.shop_contract.check_response(operation, response)
        return response

    def call_operation(self, operation_id: str, path_values: dict[str, str] | None = None, *, expect: int = 200, **options: Any) -> Any:
        """Sends one request, expects this status and returns the JSON body (None for 204)."""
        response = self.send_request(operation_id, path_values, **options)

        # A backend with its normal sign-up limit only makes the suite slower.
        for _ in range(RATE_LIMIT_WAIT_COUNT):
            if response.status_code != 429 or expect == 429:
                break
            time.sleep(int(response.headers["Retry-After"]) + 1)
            response = self.send_request(operation_id, path_values, **options)

        assert response.status_code == expect, (
            f"{operation_id}: expected {expect}, got {response.status_code}. Body: {response.text[:1000]}"
        )
        return response.json() if response.content else None

    def expect_problem(
        self, status_code: int, error_code: str, operation_id: str, path_values: dict[str, str] | None = None, *, field_errors: dict[str, str] | None = None, **options: Any
    ) -> dict[str, Any]:
        """Expects an error with this code and, when given, exactly these field errors ({field: code})."""
        problem = self.call_operation(operation_id, path_values, expect=status_code, **options)
        assert problem["code"] == error_code
        if field_errors is not None:
            assert {item["field"]: item["code"] for item in problem["errors"]} == field_errors
        return problem
