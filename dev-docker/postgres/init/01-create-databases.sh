#!/bin/sh
# Runs once, when the postgres volume is first created.
# The three backends share one database (contracts/database.md), so any of them can
# run the migrations and each one sees the data the others write.
set -e

psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname postgres \
  -c "CREATE DATABASE ecommerce;"
