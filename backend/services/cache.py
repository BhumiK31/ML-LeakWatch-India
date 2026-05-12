"""In-process TTL cache.

Phase 2 docs call for Redis; we use a process-local TTL dict to avoid
a Redis dependency in the dev loop. Swap `_backend` for a Redis client
in Phase 5 without changing call sites.
"""

from __future__ import annotations

import time
from threading import Lock
from typing import Any

from backend.config import get_settings

_settings = get_settings()
_lock = Lock()
_store: dict[str, tuple[float, Any]] = {}


def get(key: str) -> Any | None:
    with _lock:
        entry = _store.get(key)
        if not entry:
            return None
        expires_at, value = entry
        if expires_at < time.time():
            _store.pop(key, None)
            return None
        return value


def set(key: str, value: Any, ttl: int | None = None) -> None:  # noqa: A001
    ttl = ttl if ttl is not None else _settings.cache_ttl_seconds
    with _lock:
        _store[key] = (time.time() + ttl, value)


def invalidate(prefix: str = "") -> None:
    with _lock:
        if not prefix:
            _store.clear()
            return
        for k in list(_store.keys()):
            if k.startswith(prefix):
                _store.pop(k, None)
