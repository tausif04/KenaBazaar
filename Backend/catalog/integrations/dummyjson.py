"""Small, dependency-free client for the public DummyJSON products API."""
from __future__ import annotations

import json
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode, urlparse
from urllib.request import Request, urlopen

API_BASE = "https://dummyjson.com/products"


class DummyJSONAPIError(Exception):
    """Raised when DummyJSON returns an invalid or unsuccessful response."""


def fetch_products(limit: int = 30, skip: int = 0):
    """Fetch one page of products. DummyJSON supports limit/skip pagination."""
    if not 1 <= limit <= 100:
        raise ValueError("Limit must be between 1 and 100.")
    if skip < 0:
        raise ValueError("Skip cannot be negative.")

    url = f"{API_BASE}?{urlencode({'limit': limit, 'skip': skip})}"
    request = Request(
        url,
        headers={"Accept": "application/json", "User-Agent": "KenaBazaar-Demo-Importer/1.0"},
    )
    try:
        with urlopen(request, timeout=25) as response:
            body = response.read(5_000_001)
    except (HTTPError, URLError, TimeoutError) as exc:
        raise DummyJSONAPIError(f"DummyJSON request failed: {exc}") from exc

    if len(body) > 5_000_000:
        raise DummyJSONAPIError("DummyJSON response exceeded the 5 MB safety limit.")
    try:
        result = json.loads(body.decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError) as exc:
        raise DummyJSONAPIError("DummyJSON returned invalid JSON.") from exc

    products = result.get("products")
    if not isinstance(products, list):
        raise DummyJSONAPIError("DummyJSON response did not contain a products list.")
    return products, int(result.get("total") or 0)


def download_product_image(url: str, max_bytes: int = 8_000_000):
    """Download only HTTPS images hosted on DummyJSON's own CDN."""
    parsed = urlparse(url or "")
    host = (parsed.hostname or "").lower()
    if (
        parsed.scheme != "https"
        or not (host == "dummyjson.com" or host.endswith(".dummyjson.com"))
        or parsed.username
        or parsed.password
    ):
        raise ValueError("Image URL is not on the approved DummyJSON HTTPS CDN.")

    request = Request(url, headers={"User-Agent": "KenaBazaar-Demo-Importer/1.0"})
    try:
        with urlopen(request, timeout=20) as response:
            content_type = response.headers.get_content_type()
            if not content_type.startswith("image/"):
                raise ValueError(f"URL did not return an image ({content_type}).")
            content = response.read(max_bytes + 1)
    except (HTTPError, URLError, TimeoutError) as exc:
        raise ValueError(f"Could not download image: {exc}") from exc

    if len(content) > max_bytes:
        raise ValueError("Image exceeds the 8 MB import limit.")
    extensions = {
        "image/jpeg": ".jpg",
        "image/png": ".png",
        "image/webp": ".webp",
        "image/gif": ".gif",
    }
    extension = extensions.get(content_type)
    if not extension:
        raise ValueError(f"Unsupported image type: {content_type}.")
    return content, extension
