# Redis en server-proveedores

## Local
```bash
docker compose -f docker-compose.redis.yml up -d
```

`.env.local`:
```
REDIS_URL=redis://127.0.0.1:6379/0
REDIS_KEY_PREFIX=proveedores:
CATALOG_CACHE_TTL_SEC=60
SEARCH_INDEX_CACHE_TTL_SEC=1800
PRODUCT_DETAIL_CACHE_TTL_SEC=45
REVIEWS_CACHE_TTL_SEC=120
RATE_LIMIT_BACKEND=auto
RATE_LIMIT_FAIL_MODE=open
RATE_LIMIT_CATALOG_MAX=120
```

## QA / Prod (VPS sin Docker)
```bash
sudo apt install redis-server
sudo systemctl enable redis-server
```

**Prod** (DB Redis 0):
```
REDIS_URL=redis://127.0.0.1:6379/0
REDIS_KEY_PREFIX=proveedores:prod:
```

**QA** (DB Redis 1):
```
REDIS_URL=redis://127.0.0.1:6379/1
REDIS_KEY_PREFIX=proveedores:qa:
```

Misma URL en los 3 servicios con distinto `REDIS_KEY_PREFIX`. Sin Redis: fallback a memoria por proceso.

## Migración SQL (una sola vez en la BD compartida)
```bash
cd server-proveedores
npx prisma migrate deploy
# o manual: prisma/migrations/20260826183000_catalog_performance_indexes/migration.sql
```

Índices añadidos:
- `products_catalog_list_idx` — listados por categoría
- `products_active_provider_idx` — catálogo general / índice búsqueda
- `products_sku_idx` / `products_upc_idx` — sync y lookups
- `favorites_user_product_idx` — favoritos por usuario

## Health
`GET /api/v1/health/redis`

## Cachés
| Clave | TTL | Invalidación |
|-------|-----|--------------|
| `catalog:search-index:v1` | 30 min | CRUD producto, sync catálogo, pub/sub stock/reviews |
| `catalog:category:{id}` | 60 s | CRUD producto, sync, pub/sub |
| `catalog:product:{id}` | 45 s | CRUD producto, pub/sub |
| `catalog:reviews:{id}:...` | 120 s | CRUD producto, review-create (pub/sub) |
| `catalog:software:...` | 60 s | CRUD producto, sync |
| `catalog:all:*` | 60 s | CRUD producto, sync |
| `catalog:categories:all` | 60 s | CRUD categoría |
| `catalog:marcas:all` | 60 s | CRUD marca |
| `ftp:catalog:*` | 10 min | `invalidateFtpCatalogCache` |
| `fx:usd-mxn` | 1 h | — |

## Invalidación cross-service (INSERT/UPDATE/DELETE en otros backends)
Redis **no** escucha MySQL solo. Tras cambios fuera de proveedores:

1. **Pub/Sub** canal `pcinbox:catalog:invalidate:{qa|prod}`  
   - `server-pasarela-de-pagos` publica al bajar stock post-pago  
   - `pcinbox-server` publica al crear review  
   - `server-proveedores` se suscribe y llama `invalidateCatalogCache`

2. **HTTP interno** (backup/ops):  
   `POST /api/v1/internal/invalidate-catalog-cache`  
   Header: `x-internal-cache-key: $INTERNAL_CACHE_INVALIDATE_KEY`

Env recomendado (mismo valor en los 3 servicios del entorno):
```
REDIS_ENV=qa   # o prod
# opcional override:
# REDIS_CATALOG_INVALIDATE_CHANNEL=pcinbox:catalog:invalidate:qa
INTERNAL_CACHE_INVALIDATE_KEY=...secreto...
```

## Rate limit catálogo
Rutas públicas de lectura: 120 req/min por IP (además del global 200/min). Configurable con `RATE_LIMIT_CATALOG_MAX`.
