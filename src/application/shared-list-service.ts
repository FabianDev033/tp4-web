import type {
  ActionResult,
  ParticipantIdentity,
  ParticipantState,
  Product,
  ProposalFailure,
  ProposalResult,
  RoomState,
} from "../domain/models.js";
import type { ProductCatalog } from "./ports/product-catalog.js";

type StoredProduct = {
  id: number;
  title: string;
  price: number;
  image: string;
  proposedById: string;
  voterIds: Set<string>;
};

export class SharedListService {
  private readonly identities = new Map<string, ParticipantIdentity>();
  private readonly activeParticipants = new Map<string, ParticipantIdentity>();
  private readonly products = new Map<number, StoredProduct>();
  private readonly listeners = new Set<() => void>();

  constructor(
    private readonly catalog: ProductCatalog,
    private readonly catalogTimeoutMs: number,
  ) {}

  join(participantId: string, rawName: string): ActionResult {
    const name = rawName.trim();
    const nameLength = Array.from(name).length;

    if (nameLength === 0 || nameLength > 20) {
      return {
        ok: false,
        code: "invalid_name",
        message: "Ingresá un nombre de entre 1 y 20 caracteres.",
      };
    }

    if (this.activeParticipants.has(participantId)) {
      return {
        ok: false,
        code: "already_connected",
        message: "Esta identidad ya está conectada en otra pestaña.",
      };
    }

    const normalizedName = name.toLocaleLowerCase("es");
    const nameIsTaken = [...this.activeParticipants.values()].some(
      (participant) => participant.normalizedName === normalizedName,
    );
    if (nameIsTaken) {
      return {
        ok: false,
        code: "name_taken",
        message: "Ya hay una persona conectada con ese nombre.",
      };
    }

    const previousIdentity = this.identities.get(participantId);
    if (previousIdentity && previousIdentity.normalizedName !== normalizedName) {
      return {
        ok: false,
        code: "identity_name_mismatch",
        message: "Para recuperar votos y permisos, ingresá con el nombre que usaste antes.",
      };
    }

    const identity = previousIdentity ?? { id: participantId, name, normalizedName };
    identity.name = name;
    this.identities.set(participantId, identity);
    this.activeParticipants.set(participantId, identity);
    this.notify();
    return { ok: true };
  }

  leave(participantId: string): void {
    if (this.activeParticipants.delete(participantId)) this.notify();
  }

  getState(): RoomState {
    const products: Product[] = [...this.products.values()]
      .map((product) => ({
        id: product.id,
        title: product.title,
        price: product.price,
        image: product.image,
        proposedBy: this.identities.get(product.proposedById)?.name ?? "Participante",
        votes: product.voterIds.size,
      }))
      .sort((first, second) => second.votes - first.votes);

    return {
      type: "state",
      participants: [...this.activeParticipants.values()].map(({ name }) => name),
      products,
    };
  }

  getParticipantState(participantId: string): ParticipantState {
    return {
      ...this.getState(),
      ownedProductIds: [...this.products.values()]
        .filter((product) => product.proposedById === participantId)
        .map(({ id }) => id),
      votedProductIds: [...this.products.values()]
        .filter((product) => product.voterIds.has(participantId))
        .map(({ id }) => id),
    };
  }

  async propose(participantId: string, ids: number[]): Promise<ProposalResult | null> {
    if (!this.activeParticipants.has(participantId)) return null;

    const results = await Promise.all(
      ids.map(async (id) => {
        const signal = AbortSignal.timeout(this.catalogTimeoutMs);
        try {
          return { id, lookup: await this.catalog.getById(id, signal) };
        } catch {
          return {
            id,
            lookup: {
              ok: false as const,
              reason: signal.aborted ? "timeout" as const : "catalog_unavailable" as const,
            },
          };
        }
      }),
    );

    if (!this.activeParticipants.has(participantId)) return null;

    const added: number[] = [];
    const failed: ProposalFailure[] = [];
    for (const { id, lookup } of results) {
      if (!lookup.ok) {
        failed.push({ id, reason: lookup.reason });
      } else if (this.products.has(id)) {
        failed.push({ id, reason: "already_added" });
      } else {
        this.products.set(id, {
          ...lookup.product,
          proposedById: participantId,
          voterIds: new Set(),
        });
        added.push(id);
      }
    }

    if (added.length > 0) this.notify();
    return { type: "proposal_result", added, failed };
  }

  vote(participantId: string, productId: number): ActionResult {
    if (!this.activeParticipants.has(participantId)) return this.notJoined();
    const product = this.products.get(productId);
    if (!product) return this.productNotFound();
    if (product.voterIds.has(participantId)) {
      return { ok: false, code: "already_voted", message: "Ya votaste este producto." };
    }

    product.voterIds.add(participantId);
    this.notify();
    return { ok: true };
  }

  unvote(participantId: string, productId: number): ActionResult {
    if (!this.activeParticipants.has(participantId)) return this.notJoined();
    const product = this.products.get(productId);
    if (!product) return this.productNotFound();
    if (!product.voterIds.delete(participantId)) {
      return { ok: false, code: "vote_not_found", message: "Todavía no votaste este producto." };
    }

    this.notify();
    return { ok: true };
  }

  remove(participantId: string, productId: number): ActionResult {
    if (!this.activeParticipants.has(participantId)) return this.notJoined();
    const product = this.products.get(productId);
    if (!product) return this.productNotFound();
    if (product.proposedById !== participantId) {
      return { ok: false, code: "not_owner", message: "Solo quien propuso el producto puede quitarlo." };
    }

    this.products.delete(productId);
    this.notify();
    return { ok: true };
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private productNotFound(): ActionResult {
    return { ok: false, code: "product_not_found", message: "Ese producto ya no está en la lista." };
  }

  private notJoined(): ActionResult {
    return { ok: false, code: "not_joined", message: "Ingresá con tu nombre antes de enviar acciones." };
  }

  private notify(): void {
    for (const listener of this.listeners) listener();
  }
}
