export type CatalogProduct = {
  id: number;
  title: string;
  price: number;
  image: string;
};

export type Product = CatalogProduct & {
  proposedBy: string;
  votes: number;
};

export type ParticipantIdentity = {
  id: string;
  name: string;
  normalizedName: string;
};

export type RoomState = {
  type: "state";
  participants: string[];
  products: Product[];
};

export type ParticipantState = RoomState & {
  ownedProductIds: number[];
  votedProductIds: number[];
};

export type ProposalFailure = {
  id: number;
  reason: "not_found" | "timeout" | "already_added" | "catalog_unavailable";
};

export type ProposalResult = {
  type: "proposal_result";
  added: number[];
  failed: ProposalFailure[];
};

export type ActionResult =
  | { ok: true }
  | { ok: false; code: string; message: string };
