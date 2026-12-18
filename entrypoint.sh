#!/bin/sh
set -eu
mkdir -p /app/db
/opt/schema/node_modules/.bin/prisma db push --skip-generate
exec node server.js
