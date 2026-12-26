.PHONY: up down check evaluate
up:
	docker compose up -d --build --wait

down:
	docker compose down

check:
	cd backend && uv run pytest -q && uv run ruff check app tests
	cd frontend && npm test && npm run build

evaluate:
	docker compose exec -T api python -m app.evaluate
