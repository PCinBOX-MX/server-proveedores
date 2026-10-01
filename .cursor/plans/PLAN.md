# Plan: Prefill garantía al editar producto

## Objetivo
Al editar un producto, el input de garantía debe mostrar el valor guardado.

## Causa
`/getProductsByProveedor` (TechSmart/DicoTech) no devolvía `warrantyMode` / `warrantyMonths` en `PRODUCT_LOOKUP_SELECT` ni en los mappers.

## Fix
1. `server-proveedores/.../proveedores.controller.ts`: incluir warranty en select + `mapDbOnlyProduct` / `mapTechSmartItem` / `mapDicotechItem`
2. `FormProduct.tsx`: al cambiar garantía, guardar meses en memoria (años × 12) para reabrir edit sin refetch

## Nota
Reiniciar el server de proveedores para que tome el cambio.
