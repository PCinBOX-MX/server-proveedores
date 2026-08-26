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
RATE_LIMIT_BACKEND=auto
RATE_LIMIT_FAIL_MODE=open
```

## QA / Prod
- Instancia Redis gestionada (misma URL en los 3 servicios con distinto `REDIS_KEY_PREFIX`).
- Sin Redis: el servidor sigue funcionando con caché en memoria.

## Health
`GET /api/v1/health/redis`

## Cachés
| Clave | TTL | Invalidación |
|-------|-----|--------------|
| `catalog:search-index:v1` | 30 min | CRUD producto, sync catálogo |
| `catalog:all:*` | 60 s | CRUD producto, sync |
| `catalog:categories:all` | 60 s | CRUD categoría |
| `catalog:marcas:all` | 60 s | CRUD marca |
| `ftp:catalog:*` | 10 min | `invalidateFtpCatalogCache` |
| `fx:usd-mxn` | 1 h | — |
