# Root Makefile — monorepo orchestrator.
# Backend targets delegate to fastapi/Makefile. Frontend targets call npm scripts.

.DEFAULT_GOAL := help
IOS_DEVICE ?= Gengar Phone

.PHONY: help
help:
	@echo "Setup:"
	@echo "  setup            - First-time install (root, frontend, backend, hooks)"
	@echo ""
	@echo "Quality (both projects):"
	@echo "  lint             - Lint backend + frontend"
	@echo "  fix              - Lint + autofix backend + frontend"
	@echo "  typecheck        - Typecheck backend + frontend"
	@echo "  test             - Run backend tests with coverage + frontend unit tests"
	@echo "  ci               - lint + typecheck + test + line-limit + feature-map"
	@echo ""
	@echo "Backend (delegates to fastapi/Makefile):"
	@echo "  backend-<target> - any fastapi/Makefile target (e.g. backend-lint, backend-logs)"
	@echo ""
	@echo "Frontend (delegates to frontend/package.json scripts):"
	@echo "  frontend-lint frontend-fix frontend-typecheck"
	@echo "  ios             - Build, install and launch a standalone iOS Release app"
	@echo "  ios IOS_REUSE=1 - Install and launch the existing iOS build"
	@echo "  testflight      - Upload to TestFlight (automatic build number; override IOS_BUILD_NUMBER)"
	@echo ""
	@echo "Simulator verification (scripts/verify.sh):"
	@echo "  verify-build     - Build and install the dev client on the TierNerd Verify simulator (your terminal)"
	@echo "  verify-ai-login  - Store Google credentials for AI suggestions (your terminal, once)"
	@echo "  verify-up        - Start backend, Metro and the signed-in app on the simulator"
	@echo "  verify-doctor    - Check that everything verify-up started is healthy"
	@echo "  verify-reload    - Relaunch the app, keeping its storage"
	@echo "  verify-down      - Stop everything verify-up started and shut the simulator down; keeps .verify/evidence"

.PHONY: setup
setup:
	npm install
	cd frontend && npm install
	cd fastapi && uv sync --locked

.PHONY: lint fix typecheck test ci line-limit feature-map no-comments doc-budgets
lint:      backend-lint frontend-lint
fix:       backend-fix frontend-fix
typecheck: backend-typecheck frontend-typecheck
test:      backend-test frontend-unit scripts-test
ci:        backend-ci frontend-lint frontend-typecheck frontend-unit scripts-test line-limit feature-map no-comments doc-budgets

line-limit:
	@bash scripts/check-line-limit.sh

feature-map:
	@node scripts/check-feature-map.mjs

no-comments:
	@python3 scripts/check-comments.py

doc-budgets:
	@bash scripts/check-doc-budgets.sh

backend-%:
	$(MAKE) -C fastapi $*

verify-%:
	bash scripts/verify.sh $*

.PHONY: ios
ios:
	IOS_REUSE="$(IOS_REUSE)" EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID="$${EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID-1015723670625-v0h15l5cj1eotf9h4u539q878e2mclm6.apps.googleusercontent.com}" bash scripts/ios.sh "$(IOS_DEVICE)"

.PHONY: testflight
testflight:
	IOS_BUILD_NUMBER="$(IOS_BUILD_NUMBER)" bash scripts/build-ios-testflight.sh

.PHONY: frontend-lint frontend-fix frontend-typecheck frontend-unit scripts-test
frontend-lint:
	cd frontend && npm run lint && npm run format:check

frontend-fix:
	cd frontend && npm run lint:fix && npm run format

frontend-typecheck:
	cd frontend && npm run typecheck

frontend-unit:
	cd frontend && npm run test:unit

scripts-test:
	node --test scripts/ios-config.test.mjs scripts/testflight-build-number.test.mjs scripts/build-ios-testflight.test.mjs scripts/deploy-backend-if-needed.test.mjs scripts/ios.test.mjs scripts/check-feature-map.test.mjs
