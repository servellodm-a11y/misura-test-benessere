#!/usr/bin/env bash
set -euo pipefail

PG_CONTAINER="$(docker ps -q --filter "ancestor=postgres:17" | head -n1)"
: "${PG_CONTAINER:?PostgreSQL service container not found}"
DB_NAME="nextway_setter_notifications_test"

docker exec "$PG_CONTAINER" dropdb -U postgres --if-exists "$DB_NAME"
docker exec "$PG_CONTAINER" createdb -U postgres "$DB_NAME"
PSQL=(docker exec -i "$PG_CONTAINER" psql -U postgres -d "$DB_NAME" -X -v ON_ERROR_STOP=1)

"${PSQL[@]}" < scripts/nextway-setter-notification-postgres-bootstrap.sql
"${PSQL[@]}" < supabase/migrations/20261224120000_nextway_setter_calendar_notifications.sql
"${PSQL[@]}" < supabase/migrations/20261228120000_nextway_setter_notification_sources.sql
"${PSQL[@]}" < scripts/nextway-setter-notification-postgres-assertions.sql

docker exec "$PG_CONTAINER" dropdb -U postgres "$DB_NAME"
