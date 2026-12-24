"""Direct access to the backend's database, for what the API does not offer."""

import os

import pymysql
import pytest


def open_connection() -> pymysql.Connection:
    """Skips the test when the database is out of reach (a remote backend)."""
    if not os.environ.get("DB_HOST"):
        pytest.skip("DB_HOST is not set")
    return pymysql.connect(
        host=os.environ["DB_HOST"],
        port=int(os.environ.get("DB_PORT", "3306")),
        user=os.environ["DB_USERNAME"],
        password=os.environ.get("DB_PASSWORD", ""),
        database=os.environ["DB_DATABASE"],
        autocommit=True,
    )
