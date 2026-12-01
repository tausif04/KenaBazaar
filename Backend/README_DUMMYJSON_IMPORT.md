# Replace Mock.shop importer with DummyJSON

This patch adds a DummyJSON integration that maps products into the existing KenaBazaar `Product`, `Category`, `ProductVariant`, and `ProductImage` models. It does not change models or migrations.

## Apply

Copy these files into the matching locations in your Django backend:

- `catalog/integrations/dummyjson.py`
- `catalog/management/commands/import_dummyjson_products.py`

After verifying the new command works, the old Mock.shop-specific files can be removed:

- `catalog/integrations/mockshop.py`
- `catalog/management/commands/import_mock_products.py`

Do not remove `seed_demo.py`; it is a separate local demo seeder.

## Run inside Docker

First ensure a dedicated Django user exists for the demo store. The importer creates an approved `KenaBazaar Demo Store` seller profile for that user if no seller profile exists. If the user already has a different shop, it refuses to use that account.

Dry run (replace the username and exchange rate):

```powershell
docker compose exec web python manage.py import_dummyjson_products --seller-username YOUR_DEMO_USERNAME --usd-to-bdt YOUR_CURRENT_USD_BDT_RATE --limit 20 --dry-run
```

Import after reviewing the dry run:

```powershell
docker compose exec web python manage.py import_dummyjson_products --seller-username YOUR_DEMO_USERNAME --usd-to-bdt YOUR_CURRENT_USD_BDT_RATE --limit 20
```

Optional: override stock for all imported products with `--demo-stock 10`. By default, the importer uses DummyJSON's sample `stock` value. Use `--skip 20` to fetch the next page. Each invocation imports at most 100 products.

## Important behavior and limitations

- DummyJSON prices are sample USD prices; the command requires an explicit USD-to-BDT conversion rate. Verify a current rate yourself before importing.
- DummyJSON does not provide KenaBazaar-specific size/color variants. The importer creates one default variant per product to satisfy the existing cart/checkout model.
- DummyJSON products are generic sample catalog data, not verified abaya/hijab inventory or supplier data. Review product names, descriptions, prices, images, and stock before making products visible to customers.
- Product images are downloaded from HTTPS hosts under `dummyjson.com` and saved through the project's configured Django storage backend (including Cloudinary if configured).
- Existing imported records are skipped by stable slug. The command does not update or delete previously imported products.
- This importer does not modify React, serializers, APIs, database schema, or migrations.
