#!/bin/sh
# Runs once, when the postgres volume is first created.
# Each backend gets its own database so the three implementations never share state.
set -e

for db in ecommerce_php ecommerce_rust ecommerce_go; do
  psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname postgres \
    -c "CREATE DATABASE $db;"
done
