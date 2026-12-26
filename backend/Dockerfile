FROM python:3.12.12-slim
COPY --from=ghcr.io/astral-sh/uv:0.11.15 /uv /bin/uv
WORKDIR /project/backend
COPY backend/pyproject.toml backend/uv.lock ./
RUN uv sync --frozen --no-dev
ENV PATH="/project/backend/.venv/bin:$PATH" PYTHONDONTWRITEBYTECODE=1
COPY backend/ ./
COPY sample_data /project/sample_data
USER 65534
CMD ["sh","-c","alembic upgrade head && python -m app.seed && exec uvicorn app.main:app --host 0.0.0.0"]
