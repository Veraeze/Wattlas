"""One error shape for everything the API refuses:

    {"status": "invalid_request" | "not_found", "issues": [{"code", "field", "message"}]}
"""

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse


class ApiError(Exception):
    def __init__(self, code: str, message: str, field: str | None = None, http_status: int = 422):
        self.code = code
        self.message = message
        self.field = field
        self.http_status = http_status


def _body(status: str, issues: list[dict]) -> dict:
    return {"status": status, "issues": issues}


def install(app: FastAPI) -> None:
    @app.exception_handler(ApiError)
    async def api_error(_: Request, exc: ApiError) -> JSONResponse:
        status = "not_found" if exc.http_status == 404 else "invalid_request"
        issue = {"code": exc.code, "field": exc.field, "message": exc.message}
        return JSONResponse(_body(status, [issue]), status_code=exc.http_status)

    @app.exception_handler(RequestValidationError)
    async def validation_error(_: Request, exc: RequestValidationError) -> JSONResponse:
        issues = [
            {"code": "INVALID_PARAMETER", "field": str(err["loc"][-1]) if err.get("loc") else None,
             "message": err["msg"]}
            for err in exc.errors()
        ]
        return JSONResponse(_body("invalid_request", issues), status_code=422)
