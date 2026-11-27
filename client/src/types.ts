export type Product = {
  id: number;
  title: string;
  price: number;
  image: string;
  proposedBy: string;
  votes: number;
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

export type ProposalResult = {
  type: "proposal_result";
  added: number[];
  failed: { id: number; reason: string }[];
};

export type ServerError = {
  type: "error";
  code: string;
  message: string;
};

export type ServerMessage = ParticipantState | ProposalResult | ServerError;

export type ParticipantMessage =
  | { type: "join"; name: string; participantId: string }
  | { type: "propose"; ids: number[] }
  | { type: "vote" | "unvote" | "remove"; productId: number };
