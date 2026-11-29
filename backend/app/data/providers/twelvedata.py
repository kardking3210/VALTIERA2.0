"""Read-only Twelve Data FX candle adapter for market research."""
from datetime import datetime, timezone
import json
import os
import re
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request

from .http import fetch_json

BASE_URL = "https://api.twelvedata.com"
INTERVALS = {
    "1m": ("1min", 60),
    "5m": ("5min", 300),
    "15m": ("15min", 900),
    "30m": ("30min", 1800),
    "1h": ("1h", 3600),
    "4h": ("4h", 14400),
    "1d": ("1day", 86400),
    "1w": ("1week", 604800),
}


def configured() -> bool:
    return bool(os.getenv("TWELVE_DATA_API_KEY", "").strip())


def _pair(symbol: str) -> tuple[str, str]:
    requested = symbol.strip().upper().replace(" ", "")
    if re.fullmatch(r"[A-Z]{3}/[A-Z]{3}", requested):
        pair = requested
    elif re.fullmatch(r"[A-Z]{6}", requested):
        pair = f"{requested[:3]}/{requested[3:]}"
    else:
        raise ValueError("Use a forex pair such as EUR/USD or EURUSD")
    return requested, pair


def fetch_bars(symbol: str, timeframe: str = "1d", limit: int = 500) -> dict:
    requested, pair = _pair(symbol)
    if timeframe not in INTERVALS:
        raise ValueError("Twelve Data FX history supports 1m, 5m, 15m, 30m, 1h, 4h, 1d and 1w candles where your plan permits")
    if not 30 <= limit <= 1000:
        raise ValueError("Candle limit must be from 30 to 1000")
    key = os.getenv("TWELVE_DATA_API_KEY", "").strip()
    if not key:
        raise RuntimeError("Forex history requires TWELVE_DATA_API_KEY in the backend environment; the key stays server-side")

    interval, seconds = INTERVALS[timeframe]
    params = urlencode({"symbol": pair, "interval": interval, "outputsize": min(limit + 1, 1000), "timezone": "UTC", "apikey": key})
    request = Request(f"{BASE_URL}/time_series?{params}", headers={"Accept": "application/json", "User-Agent": "VALTIERA-Research/1.0"})
    try:
        payload = fetch_json(request, timeout=12)
    except HTTPError as exc:
        if exc.code in (401, 403):
            raise RuntimeError("Twelve Data denied the request; check the API key and forex endpoint entitlement") from None
        if exc.code == 429:
            raise RuntimeError("Twelve Data rate limit reached; retry after the provider limit resets") from None
        raise RuntimeError(f"Twelve Data history request failed ({exc.code})") from None
    except (URLError, TimeoutError, OSError, json.JSONDecodeError):
        raise RuntimeError("Twelve Data forex history is temporarily unavailable") from None

    if not isinstance(payload, dict):
        raise RuntimeError("Twelve Data returned an unexpected response")
    if payload.get("status") == "error" or "code" in payload and "values" not in payload:
        code = str(payload.get("code", ""))
        if code in {"401", "403"}:
            raise RuntimeError("Twelve Data rejected the API key or this account lacks forex history access")
        if code in {"429", "430", "5000"}:
            raise RuntimeError("Twelve Data API limit reached or unavailable; check your plan quota and retry later")
        if code in {"400", "404"}:
            raise RuntimeError("Twelve Data could not resolve this forex pair or interval")
        raise RuntimeError("Twelve Data could not return forex history for this pair")
    meta = payload.get("meta", {})
    returned_pair = str(meta.get("symbol", pair)).upper().replace(" ", "")
    if returned_pair not in {pair, requested}:
        raise RuntimeError("Twelve Data returned a different forex pair; no substitute data was used")
    rows = payload.get("values")
    if not isinstance(rows, list):
        raise RuntimeError("Twelve Data returned no candle history for this forex pair")

    candles = []
    volume_available = bool(rows) and all(isinstance(row, dict) and row.get("volume") not in (None, "") for row in rows)
    for row in rows:
        try:
            stamp = datetime.fromisoformat(str(row["datetime"]).replace("Z", "+00:00"))
            if stamp.tzinfo is None:
                stamp = stamp.replace(tzinfo=timezone.utc)
            timestamp = int(stamp.astimezone(timezone.utc).timestamp())
            candle = {
                "time": timestamp,
                "open": float(row["open"]),
                "high": float(row["high"]),
                "low": float(row["low"]),
                "close": float(row["close"]),
                # FX spot feeds commonly do not publish exchange volume. Keep
                # that absence explicit; the analysis engine skips volume metrics.
                "volume": float(row["volume"]) if volume_available else None,
                "close_time": timestamp + seconds,
            }
        except (KeyError, TypeError, ValueError):
            raise RuntimeError("Twelve Data returned malformed forex candle data") from None
        prices = (candle["open"], candle["high"], candle["low"], candle["close"])
        if not all(value > 0 for value in prices) or candle["high"] < max(candle["open"], candle["close"]) or candle["low"] > min(candle["open"], candle["close"]):
            raise RuntimeError("Twelve Data returned invalid forex OHLC values")
        if candle["volume"] is not None and candle["volume"] < 0:
            raise RuntimeError("Twelve Data returned invalid forex volume")
        candles.append(candle)

    now = datetime.now(timezone.utc)
    candles = sorted((c for c in candles if datetime.fromtimestamp(c["close_time"], timezone.utc) <= now), key=lambda c: c["time"])
    # Deduplicate provider rows by candle open time while preserving chronological order.
    candles = list({c["time"]: c for c in candles}.values())
    if len(candles) < 30:
        raise RuntimeError("Fewer than 30 completed Twelve Data candles are available for this pair and interval")
    return {
        "symbol": requested,
        "provider_symbol": pair,
        "timeframe": timeframe,
        "source": "Twelve Data Forex",
        "provider_status": "AVAILABLE",
        "volume_available": volume_available,
        "fetched_at": datetime.now(timezone.utc).isoformat(),
        "candles": candles[-limit:],
    }
