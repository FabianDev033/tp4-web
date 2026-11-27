import type { ProductCatalog, CatalogLookup } from "../../application/ports/product-catalog.js";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export class DummyJsonCatalog implements ProductCatalog {
  private readonly baseUrl: URL;

  constructor(baseUrl: string, private readonly delayMs: number) {
    this.baseUrl = new URL(baseUrl);
  }

  async getById(id: number, signal: AbortSignal): Promise<CatalogLookup> {
    const url = new URL(`/products/${id}`, this.baseUrl);
    if (this.delayMs > 0) url.searchParams.set("delay", String(this.delayMs));

    try {
      const response = await fetch(url, { signal });
      if (response.status === 404) return { ok: false, reason: "not_found" };
      if (!response.ok) return { ok: false, reason: "catalog_unavailable" };

      const value: unknown = await response.json();
      if (
        !isRecord(value) ||
        value.id !== id ||
        typeof value.title !== "string" ||
        typeof value.price !== "number" ||
        typeof value.thumbnail !== "string"
      ) {
        return { ok: false, reason: "catalog_unavailable" };
      }

      return {
        ok: true,
        product: { id, title: value.title, price: value.price, image: value.thumbnail },
      };
    } catch {
      return { ok: false, reason: signal.aborted ? "timeout" : "catalog_unavailable" };
    }
  }
}
