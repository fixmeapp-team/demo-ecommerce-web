"""Compares the migrated database with contracts/database.md: every table, column, index and rule.

Needs DB_HOST and the other DB_* variables; without them (a remote backend) these tests are skipped.
"""

import os
import re
from dataclasses import dataclass, field

import pymysql
import pytest

from support.shop_contract import CONTRACTS_FOLDER

DOCUMENT_TEXT = (CONTRACTS_FOLDER / "database.md").read_text(encoding="utf-8")
pytestmark = pytest.mark.skipif(not os.environ.get("DB_HOST"), reason="DB_HOST is not set")

# Laravel's own tables. The contract only says that they keep Laravel's layout.
FRAMEWORK_TABLES = {
    "migrations", "password_reset_tokens", "sessions", "cache", "cache_locks", "jobs", "job_batches", "failed_jobs",
}  # fmt: skip
SQL_TYPE_MAP = {"integer": "int", "bigint unsigned, auto-increment": "bigint unsigned", "boolean (`tinyint(1)`)": "tinyint(1)"}


@dataclass
class TableShape:
    """What both sides are turned into, so that they can be compared."""

    columns: dict[str, tuple[str, bool]] = field(default_factory=dict)  # name: (type, nullable)
    defaults: dict[str, str] = field(default_factory=dict)
    unique_keys: set[tuple[str, ...]] = field(default_factory=set)
    indexes: set[tuple[str, ...]] = field(default_factory=set)
    foreign_keys: set[tuple[str, str, str]] = field(default_factory=set)  # (column, "table.column", on delete)
    checks: dict[str, str] = field(default_factory=dict)  # constraint name: normalized condition


def normalize_check(condition: str) -> str:
    return re.sub(r"_utf8mb4|[`()\\\s]", "", condition).lower()


def split_columns(column_text: str) -> tuple[str, ...]:
    return tuple(re.findall(r"`(\w+)`", column_text))


def read_documented_tables() -> dict[str, TableShape]:
    """Reads the tables of "## Tables". A table's name is the last one named before its columns."""
    table_map: dict[str, TableShape] = {}
    table_name = ""
    for line in DOCUMENT_TEXT.split("\n## Tables\n", 1)[1].splitlines():
        if heading := re.match(r"### (\w+)", line):
            table_name = heading.group(1)
        elif named_table := re.match(r"`(\w+)`[^|]*:$", line):
            table_name = named_table.group(1)
        elif line.startswith("| ") and not line.startswith("| Column"):
            cells = [cell.strip() for cell in line.strip("|").split("|")]
            read_column_row(table_map.setdefault(table_name, TableShape()), table_name, cells)
        elif index_line := re.match(r"(Unique|Index(?:es)?): (.*)", line):
            for column_group in re.findall(r"\(([^)]*)\)", index_line.group(2)):
                shape = table_map[table_name]
                (shape.unique_keys if index_line.group(1) == "Unique" else shape.indexes).add(split_columns(column_group))
    return table_map


def read_column_row(shape: TableShape, table_name: str, cells: list[str]) -> None:
    column_name, column_type, nullable, notes = cells
    if column_name == "timestamps":
        shape.columns |= {"created_at": ("timestamp", True), "updated_at": ("timestamp", True)}
        return

    shape.columns[column_name] = (SQL_TYPE_MAP.get(column_type, column_type), nullable == "yes")
    if default := re.search(r"default `?(\w+)`?", notes):
        shape.defaults[column_name] = {"true": "1"}.get(default.group(1), default.group(1))
    if re.search(r"(^|\W)unique(\W|$)", notes):
        shape.unique_keys.add((column_name,))
    if own_index := re.search(r"index \(([^)]*)\)", notes):
        shape.indexes.add(split_columns(own_index.group(1)))
    elif re.search(r"(^|; )index$", notes):
        shape.indexes.add((column_name,))
    if foreign_key := re.search(r"→ `([\w.]+)`, `ON DELETE (\w+)`", notes):
        shape.foreign_keys.add((column_name, foreign_key.group(1), foreign_key.group(2)))
    if check := re.search(r"`CHECK \((.*?)\)`", notes):
        shape.checks[f"{table_name}_{column_name}_check"] = normalize_check(check.group(1))


@pytest.fixture(scope="module")
def database_cursor():
    connection = pymysql.connect(
        host=os.environ["DB_HOST"],
        port=int(os.environ.get("DB_PORT", "3306")),
        user=os.environ["DB_USERNAME"],
        password=os.environ.get("DB_PASSWORD", ""),
        database=os.environ["DB_DATABASE"],
    )
    with connection, connection.cursor() as cursor:
        yield cursor


def fetch_rows(cursor, statement: str) -> list[tuple]:
    cursor.execute(statement)
    return list(cursor.fetchall())


def read_actual_tables(cursor) -> dict[str, TableShape]:
    table_rows = fetch_rows(cursor, "select table_name from information_schema.tables where table_schema = database()")
    table_map = {table_name: TableShape() for (table_name,) in table_rows if table_name not in FRAMEWORK_TABLES}

    for table_name, column_name, column_type, nullable, default in fetch_rows(
        cursor,
        "select table_name, column_name, column_type, is_nullable, column_default from information_schema.columns where table_schema = database()",
    ):
        if table_name in table_map:
            table_map[table_name].columns[column_name] = (column_type, nullable == "YES")
            if default is not None:
                table_map[table_name].defaults[column_name] = default

    for table_name, index_name, non_unique, column_names in fetch_rows(
        cursor,
        "select table_name, index_name, non_unique, group_concat(column_name order by seq_in_index) from information_schema.statistics"
        " where table_schema = database() and index_name <> 'PRIMARY' group by table_name, index_name, non_unique",
    ):
        if table_name in table_map:
            shape = table_map[table_name]
            (shape.indexes if non_unique else shape.unique_keys).add(tuple(column_names.split(",")))

    for table_name, column_name, target_table, target_column, delete_rule in fetch_rows(
        cursor,
        "select k.table_name, k.column_name, k.referenced_table_name, k.referenced_column_name, r.delete_rule"
        " from information_schema.key_column_usage k join information_schema.referential_constraints r"
        " on r.constraint_schema = k.constraint_schema and r.constraint_name = k.constraint_name"
        " where k.table_schema = database() and k.referenced_table_name is not null",
    ):
        if table_name in table_map:
            table_map[table_name].foreign_keys.add((column_name, f"{target_table}.{target_column}", delete_rule.replace("NO ACTION", "RESTRICT")))

    for table_name, constraint_name, check_clause in fetch_rows(
        cursor,
        "select t.table_name, t.constraint_name, c.check_clause from information_schema.table_constraints t"
        " join information_schema.check_constraints c on c.constraint_schema = t.constraint_schema and c.constraint_name = t.constraint_name"
        " where t.table_schema = database()",
    ):
        if table_name in table_map:
            table_map[table_name].checks[constraint_name] = normalize_check(check_clause)

    return table_map


def test_tables_are_the_documented_ones(database_cursor):
    assert read_actual_tables(database_cursor).keys() == read_documented_tables().keys()


@pytest.mark.parametrize("table_name", sorted(read_documented_tables()))
@pytest.mark.parametrize("aspect", ["columns", "defaults", "unique_keys", "foreign_keys", "checks"])
def test_table_matches_the_document(database_cursor, table_name, aspect):
    actual_shape, documented_shape = read_actual_tables(database_cursor)[table_name], read_documented_tables()[table_name]
    assert getattr(actual_shape, aspect) == getattr(documented_shape, aspect)


@pytest.mark.parametrize("table_name", sorted(read_documented_tables()))
def test_indexes_match_the_document(database_cursor, table_name):
    actual_shape, documented_shape = read_actual_tables(database_cursor)[table_name], read_documented_tables()[table_name]
    # MySQL needs an index on every foreign key and may add it by itself.
    foreign_key_indexes = {(column_name,) for column_name, _, _ in actual_shape.foreign_keys}
    assert actual_shape.indexes - foreign_key_indexes == documented_shape.indexes - foreign_key_indexes


def test_migrations_are_the_documented_ones(database_cursor):
    migration_section = DOCUMENT_TEXT.split("\n## Migrations\n", 1)[1].split("\n## Tables\n", 1)[0]
    documented_names = re.findall(r"^\| \d+ \| `(\w+)`", migration_section, re.MULTILINE)
    assert [name for (name,) in fetch_rows(database_cursor, "select migration from migrations order by id")] == documented_names


def test_idempotency_keys_are_case_sensitive(database_cursor):
    collation_rows = fetch_rows(
        database_cursor,
        "select column_name, collation_name from information_schema.columns where table_schema = database()"
        " and collation_name is not null and collation_name <> 'utf8mb4_unicode_ci'",
    )
    assert collation_rows == [("idempotency_key", "utf8mb4_bin")]
