"""Reads contracts/openapi.yaml and checks responses against it."""

import re
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import requests
import schemathesis
import yaml

CONTRACTS_FOLDER = Path(__file__).resolve().parents[2] / "contracts"
CONTRACT_PATH = CONTRACTS_FOLDER / "openapi.yaml"
HTTP_METHODS = {"get", "post", "put", "patch", "delete"}


@dataclass(frozen=True)
class ContractOperation:
    operation_id: str
    http_method: str
    url_template: str
    raw_definition: dict[str, Any]

    @property
    def needs_token(self) -> bool:
        return bool(self.raw_definition.get("security"))

    @property
    def is_admin_area(self) -> bool:
        return self.url_template.startswith("/v1/admin/")

    @property
    def needs_admin(self) -> bool:
        return self.is_admin_area and self.needs_token


class ShopContract:
    def __init__(self) -> None:
        self.api_schema = schemathesis.openapi.from_path(CONTRACT_PATH)
        self.raw_document = yaml.safe_load(CONTRACT_PATH.read_text(encoding="utf-8"))
        self.operation_map = {
            definition["operationId"]: ContractOperation(definition["operationId"], method.upper(), url_template, definition)
            for url_template, path_item in self.raw_document["paths"].items()
            for method, definition in path_item.items()
            if method in HTTP_METHODS
        }

    def resolve_reference(self, node: dict[str, Any]) -> dict[str, Any]:
        while "$ref" in node:
            target: Any = self.raw_document
            for key in node["$ref"].removeprefix("#/").split("/"):
                target = target[key]
            node = target
        return node

    def list_query_parameters(self, operation: ContractOperation) -> dict[str, dict[str, Any]]:
        parameters = map(self.resolve_reference, operation.raw_definition.get("parameters", []))
        return {parameter["name"]: parameter["schema"] for parameter in parameters if parameter["in"] == "query"}

    def find_error_codes(self, operation: ContractOperation, status_code: int) -> set[str]:
        """The `code` values the contract names in the description of one response."""
        response_definition = self.resolve_reference(operation.raw_definition["responses"][str(status_code)])
        return set(re.findall(r"[Cc]ode `([a-z_]+)`", response_definition["description"]))

    def check_response(self, operation: ContractOperation, response: requests.Response) -> None:
        """Fails unless the status, headers, body and error code are what the contract says."""
        documented_items = operation.raw_definition["responses"]
        assert str(response.status_code) in documented_items, (
            f"{operation.operation_id} answered {response.status_code}, which the contract does not list. Body: {response.text[:500]}"
        )
        api_operation = self.api_schema.find_operation_by_id(operation.operation_id)
        api_operation.validate_response(response)

        if response.status_code == 204:
            assert response.content == b"", f"{operation.operation_id}: 204 has no body"

        if response.status_code >= 400:
            assert response.headers["Content-Type"].startswith("application/problem+json")
            problem = response.json()
            assert problem["status"] == response.status_code
            assert problem["type"] == f"/problems/{problem['code']}"
            assert problem["code"] in self.find_error_codes(operation, response.status_code), (
                f"{operation.operation_id} answered code {problem['code']}, which the contract does not list for {response.status_code}"
            )
