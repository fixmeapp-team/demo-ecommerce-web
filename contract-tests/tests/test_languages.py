"""Server-made text follows Accept-Language; codes never change."""

import pytest

from support.shop_data import UNKNOWN_ID


@pytest.mark.parametrize(
    ("status_code", "error_code", "operation_id", "path_values", "options"),
    [
        (401, "unauthenticated", "getMe", None, {}),
        (404, "not_found", "getProduct", {"product_id": UNKNOWN_ID}, {}),
        (400, "bad_request", "listProducts", None, {"query": {"sort": "colour"}}),
        (422, "validation_failed", "register", None, {"body": {"first_name": "A"}}),
    ],
)
def test_errors_are_translated(anonymous_client, status_code, error_code, operation_id, path_values, options):
    english_problem, vietnamese_problem = (
        anonymous_client.expect_problem(status_code, error_code, operation_id, path_values, language=language, **options) for language in ("en", "vi")
    )
    assert english_problem["title"] != vietnamese_problem["title"]
    for english_error, vietnamese_error in zip(english_problem.get("errors", []), vietnamese_problem.get("errors", []), strict=True):
        assert (english_error["field"], english_error["code"]) == (vietnamese_error["field"], vietnamese_error["code"])
        assert english_error["message"] != vietnamese_error["message"]


@pytest.mark.parametrize(("requested_language", "expected_language"), [("en-US,vi;q=0.5", "en"), ("fr", "vi"), ("", "vi")])
def test_language_falls_back_to_vietnamese(anonymous_client, requested_language, expected_language):
    expected_problem = anonymous_client.expect_problem(401, "unauthenticated", "getMe", language=expected_language)
    assert anonymous_client.expect_problem(401, "unauthenticated", "getMe", language=requested_language) == expected_problem
