"""Small client for Shopify's public Mock.shop Storefront GraphQL API."""

from __future__ import annotations

import json
import re
from urllib.error import HTTPError, URLError
from urllib.parse import urlparse
from urllib.request import Request, urlopen


class MockShopAPIError(Exception):
    """Raised when Mock.shop returns an invalid or unsuccessful response."""


_STORE_DOMAIN_RE = re.compile(r"^(?:[a-z0-9-]+\.)?mock\.shop$")

PRODUCTS_QUERY = """
query ImportProducts($first: Int!, $after: String) {
  products(first: $first, after: $after) {
    pageInfo {
      hasNextPage
      endCursor
    }
    nodes {
      id
      handle
      title
      description
      productType
      featuredImage {
        url
        altText
      }
      images(first: 10) {
        nodes {
          url
          altText
        }
      }
      priceRange {
        minVariantPrice {
          amount
          currencyCode
        }
      }
      variants(first: 100) {
        pageInfo {
          hasNextPage
        }
        nodes {
          id
          title
          sku
          availableForSale
          price {
            amount
            currencyCode
          }
          selectedOptions {
            name
            value
          }
        }
      }
    }
  }
}
"""


def validate_store_domain(domain: str) -> str:
    """Accept only Mock.shop hosts, preventing arbitrary outbound requests."""
    domain = (domain or "").strip().lower()
    if not _STORE_DOMAIN_RE.fullmatch(domain):
        raise ValueError(
            "Store must be a Mock.shop domain, e.g. apparel.mock.shop or mock.shop."
        )
    return domain


def _graphql_request(domain: str, query: str, variables: dict) -> dict:
    domain = validate_store_domain(domain)
    url = f"https://{domain}/api"
    payload = json.dumps({"query": query, "variables": variables}).encode("utf-8")
    request = Request(
        url,
        data=payload,
        headers={"Content-Type": "application/json", "Accept": "application/json"},
        method="POST",
    )

    try:
        with urlopen(request, timeout=25) as response:
            body = response.read(5_000_001)
    except (HTTPError, URLError, TimeoutError) as exc:
        raise MockShopAPIError(f"Mock.shop request failed: {exc}") from exc

    if len(body) > 5_000_000:
        raise MockShopAPIError("Mock.shop response exceeded the 5 MB safety limit.")

    try:
        result = json.loads(body.decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError) as exc:
        raise MockShopAPIError("Mock.shop returned invalid JSON.") from exc

    if result.get("errors"):
        messages = "; ".join(
            item.get("message", "Unknown GraphQL error")
            for item in result["errors"]
        )
        raise MockShopAPIError(f"Mock.shop GraphQL error: {messages}")

    if not isinstance(result.get("data"), dict):
        raise MockShopAPIError("Mock.shop response did not contain GraphQL data.")
    return result["data"]


def fetch_products(domain: str, limit: int):
    """Yield products using Storefront API cursor pagination."""
    if not 1 <= limit <= 250:
        raise ValueError("Limit must be between 1 and 250.")

    cursor = None
    fetched = 0
    while fetched < limit:
        page_size = min(50, limit - fetched)
        data = _graphql_request(
            domain,
            PRODUCTS_QUERY,
            {"first": page_size, "after": cursor},
        )
        connection = data.get("products") or {}
        nodes = connection.get("nodes") or []
        for product in nodes:
            yield product
            fetched += 1
            if fetched >= limit:
                return

        page_info = connection.get("pageInfo") or {}
        if not page_info.get("hasNextPage") or not page_info.get("endCursor"):
            return
        cursor = page_info["endCursor"]


def download_product_image(url: str, max_bytes: int = 8_000_000):
    """Download an image only from known public image CDNs.

    Returns (bytes, extension). Untrusted arbitrary hosts are rejected to reduce
    SSRF risk from URLs returned by an external catalog API.
    """
    parsed = urlparse(url or "")
    host = (parsed.hostname or "").lower()
    allowed_host = (
        host == "cdn.shopify.com"
        or host.endswith(".shopifycdn.net")
        or host == "images.unsplash.com"
    )
    if parsed.scheme != "https" or not allowed_host or parsed.username or parsed.password:
        raise ValueError("Image URL is not on an approved HTTPS image host.")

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
