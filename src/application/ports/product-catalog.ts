import type { CatalogProduct } from "../../domain/models.js";

export type CatalogLookup =
  | { ok: true; product: CatalogProduct }
  | { ok: false; reason: "not_found" | "timeout" | "catalog_unavailable" };

export interface ProductCatalog {
  getById(id: number, signal: AbortSignal): Promise<CatalogLookup>;
}
