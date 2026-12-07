#!/usr/bin/env bash
set -euo pipefail
echo "== lint =="      && npm run lint
echo "== typecheck ==" && npm run typecheck
echo "== test =="      && npm run test
echo "== guard =="     && npm run test:guard
echo "== build =="     && npm run build
echo "VERIFY OK"
