"""Run with: uvicorn app.main:app --reload  (from backend/)"""

from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.gzip import GZipMiddleware

from pipeline.config import PROCESSED_DIR

from . import errors
from .routes import router
from .store import DataStore


def create_app(data_dir: Path = PROCESSED_DIR) -> FastAPI:
    app = FastAPI(title="Wattlas API", version="0.3.0")
    app.state.store = DataStore(data_dir)
    # The map outline and long series compress to about a third of their size.
    app.add_middleware(GZipMiddleware, minimum_size=1024)
    errors.install(app)
    app.include_router(router)
    return app


app = create_app()
