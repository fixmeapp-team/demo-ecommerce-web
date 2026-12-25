"""Calls from a browser: the web app's address may read every answer, other addresses may not."""

import os

import pytest
import requests

from support.api_client import BASE_URL, REQUEST_TIMEOUT_SECONDS

WEB_ORIGIN = os.environ.get("WEB_ORIGIN", "http://localhost:5173")
OTHER_ORIGIN = "https://evil.example"


def send_from_page(http_method: str, url_path: str, origin: str = WEB_ORIGIN, **headers: str) -> requests.Response:
    return requests.request(http_method, BASE_URL + url_path, headers={"Origin": origin, **headers}, timeout=REQUEST_TIMEOUT_SECONDS)


def split_header(response: requests.Response, header_name: str) -> set[str]:
    return {part.strip().lower() for part in response.headers.get(header_name, "").split(",")}


@pytest.mark.parametrize(
    ("http_method", "url_path", "status_code"),
    [("GET", "/v1/languages", 200), ("GET", "/v1/products?sort=colour", 400), ("GET", "/v1/me", 401), ("GET", "/v1/nope", 404)],
)
def test_the_web_app_reads_answers_and_errors(http_method, url_path, status_code):
    response = send_from_page(http_method, url_path)
    assert response.status_code == status_code
    assert response.headers["Access-Control-Allow-Origin"] == WEB_ORIGIN
    assert {"content-language", "content-market", "retry-after"} <= split_header(response, "Access-Control-Expose-Headers")


@pytest.mark.parametrize("requested_method", ["GET", "POST", "PUT", "PATCH", "DELETE"])
def test_preflight_allows_what_the_contract_needs(requested_method):
    request_headers = {
        "Access-Control-Request-Method": requested_method,
        "Access-Control-Request-Headers": "accept-language,authorization,content-type,idempotency-key,x-market",
    }
    response = requests.options(f"{BASE_URL}/v1/me/orders", headers={"Origin": WEB_ORIGIN, **request_headers}, timeout=REQUEST_TIMEOUT_SECONDS)
    assert response.ok
    assert response.headers["Access-Control-Allow-Origin"] == WEB_ORIGIN
    assert requested_method.lower() in split_header(response, "Access-Control-Allow-Methods")
    assert {"accept-language", "authorization", "content-type", "idempotency-key", "x-market"} <= split_header(response, "Access-Control-Allow-Headers")


def test_other_addresses_get_no_permission():
    response = send_from_page("GET", "/v1/languages", OTHER_ORIGIN)
    assert response.headers.get("Access-Control-Allow-Origin") not in ("*", OTHER_ORIGIN)
