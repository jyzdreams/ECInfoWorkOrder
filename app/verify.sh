#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
npm ci
npm run build

# A fresh project owns only this run's database. Never mount a developer volume.
export DB_PASSWORD=$(openssl rand -hex 20)
export MINIO_PASSWORD=$(openssl rand -hex 20)
export LOCAL_PASSWORD=$(openssl rand -hex 20)
export DB_PORT=0
project="ec-pr01-$(openssl rand -hex 6)"
compose() { docker compose -f docker-compose.yml -p "$project" "$@"; }
compose config -q
trap 'compose down -v' EXIT
compose up -d --wait db
export TEST_DB_PORT="$(compose port db 3306 | awk -F: '{print $NF}')"
export TEST_DB_PASSWORD="$DB_PASSWORD"
mvn -B -f api/pom.xml test
