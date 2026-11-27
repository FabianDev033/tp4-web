import { WebSocket, WebSocketServer, type RawData } from "ws";
import type { Server } from "node:http";
import type { ParticipantState, ProposalResult } from "../../domain/models.js";
import { SharedListService } from "../../application/shared-list-service.js";

type IncomingMessage =
  | { type: "join"; name: string; participantId: string }
  | { type: "propose"; ids: number[] }
  | { type: "vote" | "unvote" | "remove"; productId: number };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isIncomingMessage(value: unknown): value is IncomingMessage {
  if (!isRecord(value)) return false;

  if (
    value.type === "join" &&
    Object.keys(value).length === 3 &&
    typeof value.name === "string" &&
    typeof value.participantId === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value.participantId)
  ) return true;

  if (
    value.type === "propose" &&
    Object.keys(value).length === 2 &&
    Array.isArray(value.ids) &&
    value.ids.length > 0 &&
    value.ids.length <= 10 &&
    value.ids.every((id) => Number.isSafeInteger(id) && id > 0)
  ) return true;

  return (
    ["vote", "unvote", "remove"].includes(String(value.type)) &&
    Object.keys(value).length === 2 &&
    Number.isSafeInteger(value.productId) &&
    Number(value.productId) > 0
  );
}

function rawDataToString(data: RawData): string {
  if (Array.isArray(data)) return Buffer.concat(data).toString("utf8");
  if (data instanceof ArrayBuffer) return new TextDecoder().decode(data);
  return data.toString("utf8");
}

export function attachParticipantSockets(server: Server, room: SharedListService): void {
  const webSocketServer = new WebSocketServer({ server, path: "/ws" });
  const connections = new Map<string, WebSocket>();
  const participantIds = new Map<WebSocket, string>();

  function send(socket: WebSocket, message: unknown): void {
    if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
  }

  function sendError(socket: WebSocket, code: string, message: string): void {
    send(socket, { type: "error", code, message });
  }

  function sendState(socket: WebSocket, participantId: string): void {
    const state: ParticipantState = room.getParticipantState(participantId);
    send(socket, state);
  }

  room.subscribe(() => {
    for (const [participantId, socket] of connections) sendState(socket, participantId);
  });

  webSocketServer.on("connection", (socket) => {
    socket.on("message", (data) => {
      let message: unknown;
      try {
        message = JSON.parse(rawDataToString(data));
      } catch {
        sendError(socket, "invalid_message", "El mensaje debe ser JSON válido.");
        return;
      }

      if (!isIncomingMessage(message)) {
        sendError(socket, "invalid_message", "El mensaje no tiene el formato esperado.");
        return;
      }

      if (message.type === "join") {
        if (participantIds.has(socket)) {
          sendError(socket, "already_joined", "Esta conexión ya ingresó a la lista.");
          return;
        }

        const result = room.join(message.participantId, message.name);
        if (!result.ok) {
          sendError(socket, result.code, result.message);
          return;
        }

        participantIds.set(socket, message.participantId);
        connections.set(message.participantId, socket);
        sendState(socket, message.participantId);
        return;
      }

      const participantId = participantIds.get(socket);
      if (!participantId) {
        sendError(socket, "not_joined", "Ingresá con tu nombre antes de enviar acciones.");
        return;
      }

      if (message.type === "propose") {
        void room.propose(participantId, message.ids).then((result: ProposalResult | null) => {
          if (result) send(socket, result);
        });
        return;
      }

      const result =
        message.type === "vote"
          ? room.vote(participantId, message.productId)
          : message.type === "unvote"
            ? room.unvote(participantId, message.productId)
            : room.remove(participantId, message.productId);

      if (!result.ok) sendError(socket, result.code, result.message);
    });

    socket.on("close", () => {
      const participantId = participantIds.get(socket);
      if (!participantId) return;

      participantIds.delete(socket);
      connections.delete(participantId);
      room.leave(participantId);
    });
  });
}
