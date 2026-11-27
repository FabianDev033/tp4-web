import type { Express } from "express";
import { SharedListService } from "../../application/shared-list-service.js";

export function attachScreenEvents(app: Express, room: SharedListService): void {
  app.get("/events", (request, response) => {
    response.set({
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    });
    response.flushHeaders();

    const sendState = () => {
      response.write(`event: state\ndata: ${JSON.stringify(room.getState())}\n\n`);
    };
    const unsubscribe = room.subscribe(sendState);
    sendState();

    request.on("close", unsubscribe);
  });
}
