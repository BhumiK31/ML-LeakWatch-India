from __future__ import annotations

from slowapi import Limiter
from slowapi.util import get_remote_address

from backend.config import get_settings

_settings = get_settings()

limiter = Limiter(key_func=get_remote_address, default_limits=[_settings.rate_limit_anon])

__all__ = ["limiter"]
