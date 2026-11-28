# ml-service container — local dev (via docker compose) and the Hugging Face Docker Space.
# Python 3.12 to match .python-version; CPU-only torch (see [tool.uv.sources] in pyproject.toml).
FROM python:3.12-slim

COPY --from=ghcr.io/astral-sh/uv:0.11 /uv /uvx /bin/

# Hugging Face Spaces run containers as uid 1000. Create the user up front and install as that
# user: a `chown -R` at the end would copy the whole virtualenv into a second layer (~2x size).
RUN useradd -m -u 1000 app
WORKDIR /app
RUN chown app /app
USER app

ENV UV_COMPILE_BYTECODE=1 \
    UV_LINK_MODE=copy \
    UV_PYTHON_DOWNLOADS=never \
    UV_NO_CACHE=1 \
    HF_HOME=/app/.cache/huggingface \
    PATH="/app/.venv/bin:$PATH" \
    PORT=7860

# Dependencies first, so code edits don't invalidate the (large) dependency layer.
COPY --chown=app pyproject.toml uv.lock .python-version ./
RUN uv sync --frozen --no-dev --no-install-project

COPY --chown=app app ./app
COPY --chown=app training ./training

# Bake FinBERT into the image so the first request (and every cold start) skips a ~400 MB download.
# Set PRELOAD_MODEL=0 for a faster build when the model cache is mounted as a volume instead.
ARG PRELOAD_MODEL=1
RUN mkdir -p "$HF_HOME" && if [ "$PRELOAD_MODEL" = "1" ]; then \
      python -c "from transformers import pipeline; pipeline('text-classification', model='ProsusAI/finbert')"; \
    fi

EXPOSE 7860
CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT}"]
