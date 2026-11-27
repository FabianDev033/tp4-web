import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type { Server } from "node:http";
import express, { type Express } from "express";

export async function attachFrontend(app: Express, server: Server): Promise<void> {
  const clientDirectory = fileURLToPath(new URL("../../../client/", import.meta.url));
  const builtClient = join(clientDirectory, "dist");

  if (process.argv.includes("--production")) {
    app.use(express.static(builtClient));
    app.get(["/", "/screen"], (_request, response) => {
      response.sendFile(join(builtClient, "index.html"));
    });
    return;
  }

  const { createServer } = await import("vite");
  const vite = await createServer({
    configFile: join(clientDirectory, "vite.config.ts"),
    root: clientDirectory,
    appType: "spa",
    server: {
      middlewareMode: { server },
      ws: { server, path: "/vite-hmr" },
    },
  });

  app.use(vite.middlewares);
}
