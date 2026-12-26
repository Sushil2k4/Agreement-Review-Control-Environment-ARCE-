"""Bound requests before multipart decoding. Never record query strings or input."""

import json
import logging
import time
from collections import defaultdict, deque
from uuid import uuid4

from fastapi import Request
from sqlalchemy.exc import SQLAlchemyError
from starlette.responses import JSONResponse
from starlette.types import ASGIApp, Message, Receive, Scope, Send

logger = logging.getLogger("uvicorn.error")
buckets: dict[tuple[str, str], deque] = defaultdict(deque)


def limited(key: tuple[str, str], limit: int) -> bool:
    now = time.monotonic()
    if len(buckets) > 4096:
        for k in list(buckets):
            if not buckets[k] or buckets[k][-1] < now - 60:
                del buckets[k]
        if len(buckets) > 4096:
            return True
    slot = buckets[key]
    while slot and slot[0] < now - 60:
        slot.popleft()
    if len(slot) >= limit:
        return True
    slot.append(now)
    return False


class Boundary:
    def __init__(self, app: ASGIApp):
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
        start = time.monotonic()
        request = Request(scope, receive)
        rid = uuid4().hex
        status = 500
        sent = False
        error = None

        async def emit(message: Message) -> None:
            nonlocal status, sent
            if message["type"] == "http.response.start":
                status = message["status"]
                sent = True
                message.setdefault("headers", []).extend(
                    [
                        (b"x-request-id", rid.encode()),
                        (b"cache-control", b"no-store"),
                        (b"x-content-type-options", b"nosniff"),
                    ]
                )
            await send(message)

        async def reject(code: int, reason: str) -> None:
            await JSONResponse({"detail": reason}, code)(scope, receive, emit)

        try:
            if request.method in ("POST", "PUT", "PATCH", "DELETE"):
                path = scope["path"].rstrip("/")
                host = request.client.host if request.client else "unknown"
                membership = path.endswith("/users") or "/users/" in path
                if limited(
                    (host, "membership" if membership else "write"),
                    12 if membership else 120,
                ):
                    await reject(429, "Too many requests. Retry in a minute.")
                    return
                limit = (
                    6 * 1024**2 if path.endswith(("/versions", "/documents")) else 65536
                )
                length = request.headers.get("content-length", "0")
                if not length.isdecimal() or len(length) > 10 or int(length) > limit:
                    await reject(413, "Request too large")
                    return
                data = bytearray()
                async for chunk in request.stream():
                    if len(data) + len(chunk) > limit:
                        await reject(413, "Request too large")
                        return
                    data.extend(chunk)
                consumed = False

                async def replay() -> Message:
                    nonlocal consumed
                    if consumed:
                        return await receive()
                    consumed = True
                    return {
                        "type": "http.request",
                        "body": bytes(data),
                        "more_body": False,
                    }

                await self.app(scope, replay, emit)
            else:
                await self.app(scope, receive, emit)
        except Exception as exc:
            error = type(exc).__name__
            if not sent:
                if isinstance(exc, SQLAlchemyError):
                    await reject(503, "Database unavailable")
                else:
                    await reject(500, "Operation failed")
        finally:
            logger.info(
                json.dumps(
                    dict(
                        request_id=rid,
                        method=request.method,
                        path=getattr(scope.get("route"), "path", "unmatched"),
                        status=status,
                        duration_ms=round((time.monotonic() - start) * 1000, 2),
                        error=error or (f"HTTP_{status}" if status >= 400 else None),
                    )
                )
            )
