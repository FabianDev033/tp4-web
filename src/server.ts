import { createServer } from "node:http";
import express from "express";
import { DummyJsonCatalog } from "./adapters/catalog/dummy-json-catalog.js";
import { attachFrontend } from "./adapters/http/frontend.js";
import { attachScreenEvents } from "./adapters/sse/screen-events.js";
import { attachParticipantSockets } from "./adapters/websocket/participant-socket.js";
import { SharedListService } from "./application/shared-list-service.js";

function readIntegerSetting(name: string, fallback: number, min: number, max: number): number {
  const value = Number(process.env[name] ?? fallback);
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new Error(`${name} debe ser un entero entre ${min} y ${max}.`);
  }
  return value;
}

const port = readIntegerSetting("PORT", 3000, 1, 65535);
const catalogBaseUrl = process.env.CATALOG_BASE_URL ?? "https://dummyjson.com";
const catalogTimeoutMs = readIntegerSetting("CATALOG_TIMEOUT_MS", 3000, 1, 60000);
const catalogDelayMs = readIntegerSetting("CATALOG_DELAY_MS", 0, 0, 5000);

async function start(): Promise<void> {
  const app = express();
  const server = createServer(app);
  const catalog = new DummyJsonCatalog(catalogBaseUrl, catalogDelayMs);
  const room = new SharedListService(catalog, catalogTimeoutMs);

  attachScreenEvents(app, room);
  attachParticipantSockets(server, room);
  await attachFrontend(app, server);

  server.listen(port, () => {
    console.log(`Servidor disponible en http://localhost:${port}`);
  });
}

void start().catch((error: unknown) => {
  console.error("No se pudo iniciar el servidor:", error);
  process.exitCode = 1;
});
