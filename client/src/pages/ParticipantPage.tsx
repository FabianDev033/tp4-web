import { useEffect, useRef, useState, type FormEvent } from "react";
import { ProductCard } from "../components/ProductCard";
import type { ParticipantMessage, ParticipantState, ProposalResult, ServerMessage } from "../types";

const feedbackText: Record<string, string> = {
  not_found: "no existe en el catálogo",
  timeout: "el catálogo tardó demasiado",
  already_added: "ya estaba en la lista",
  catalog_unavailable: "el catálogo no respondió correctamente",
};

function participantIdFor(name: string): string {
  const key = `tp4:identity:${name.toLocaleLowerCase("es")}`;
  const existingId = localStorage.getItem(key);
  if (existingId) return existingId;

  const newId = crypto.randomUUID();
  localStorage.setItem(key, newId);
  return newId;
}

function parseIds(value: string): number[] | null {
  const parts = value.split(/[\s,]+/).filter(Boolean);
  const ids = parts.map(Number);
  if (
    ids.length === 0 ||
    ids.length > 10 ||
    ids.some((id) => !Number.isSafeInteger(id) || id <= 0)
  ) return null;
  return ids;
}

/* ---- Solo presentación: clasifica el texto ya existente para darle estilo ---- */

const focus =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700";
const inputClass = `min-h-11 min-w-0 flex-1 rounded-md border border-zinc-300 bg-white px-3 text-base text-zinc-900 placeholder:text-zinc-400 ${focus}`;
const primaryButton = `inline-flex min-h-11 items-center justify-center rounded-md bg-emerald-800 px-4 text-sm font-medium text-white transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50 ${focus}`;
const outlineButton = `inline-flex min-h-10 items-center justify-center rounded-md border border-zinc-300 bg-white px-3 text-sm font-medium text-zinc-900 transition-colors hover:bg-zinc-50 ${focus}`;

function toneOf(text: string): "info" | "loading" | "error" {
  if (/^(Consultando|Conectando)/.test(text)) return "loading";
  if (/ID \d+:|no se pudo|no se agregó|inválido|debe tener|Ingresá entre|no respondió/i.test(text)) {
    return "error";
  }
  return "info";
}

function Note({ text }: { text: string }) {
  const tone = toneOf(text);
  if (tone === "error") {
    return (
      <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-900">
        {text}
      </p>
    );
  }
  return (
    <p role="status" aria-live="polite" className="flex items-center gap-2 text-sm text-zinc-700">
      {tone === "loading" && (
        <span
          aria-hidden="true"
          className="size-3.5 shrink-0 rounded-full border-2 border-zinc-300 border-t-emerald-700 motion-safe:animate-spin"
        />
      )}
      {text}
    </p>
  );
}

export function ParticipantPage() {
  const socket = useRef<WebSocket | null>(null);
  const [name, setName] = useState(() => localStorage.getItem("tp4:last-name") ?? "");
  const [joined, setJoined] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [status, setStatus] = useState("Ingresá tu nombre para sumarte.");
  const [feedback, setFeedback] = useState("");
  const [idsInput, setIdsInput] = useState("");
  const [state, setState] = useState<ParticipantState | null>(null);

  useEffect(() => () => socket.current?.close(), []);

  function send(message: ParticipantMessage) {
    if (socket.current?.readyState === WebSocket.OPEN) {
      socket.current.send(JSON.stringify(message));
    }
  }

  function join(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanName = name.trim();
    if (!cleanName || [...cleanName].length > 20) {
      setStatus("El nombre debe tener entre 1 y 20 caracteres.");
      return;
    }

    socket.current?.close();
    const participantId = participantIdFor(cleanName);
    localStorage.setItem("tp4:last-name", cleanName);
    setConnecting(true);
    setStatus("Conectando…");

    const connection = new WebSocket(
      `${location.protocol === "https:" ? "wss:" : "ws:"}//${location.host}/ws`,
    );
    socket.current = connection;

    connection.addEventListener("open", () => {
      const message: ParticipantMessage = { type: "join", name: cleanName, participantId };
      connection.send(JSON.stringify(message));
    });

    connection.addEventListener("message", (event) => {
      let message: ServerMessage;
      try {
        message = JSON.parse(event.data) as ServerMessage;
      } catch {
        setStatus("El servidor envió un mensaje inválido.");
        return;
      }

      if (message.type === "error") {
        setConnecting(false);
        setStatus(message.message);
      } else if (message.type === "proposal_result") {
        setFeedback(formatProposalResult(message));
      } else {
        setState(message);
        setJoined(true);
        setConnecting(false);
        setStatus(`Conectada como ${cleanName}`);
      }
    });

    connection.addEventListener("close", () => {
      if (socket.current !== connection) return;
      setJoined(false);
      setConnecting(false);
      setState(null);
      setStatus("Desconectada. Ingresá tu nombre para volver.");
    });

    connection.addEventListener("error", () => {
      setConnecting(false);
      setStatus("No se pudo conectar con el servidor.");
    });
  }

  function propose(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const ids = parseIds(idsInput);
    if (!ids) {
      setFeedback("Ingresá entre 1 y 10 IDs enteros positivos.");
      return;
    }

    setFeedback("Consultando el catálogo…");
    send({ type: "propose", ids });
  }

  function formatProposalResult(result: ProposalResult): string {
    const added = result.added.length
      ? `Agregados: ${result.added.join(", ")}.`
      : "No se agregó ningún producto.";
    const failures = result.failed.map(
      ({ id, reason }) => `ID ${id}: ${feedbackText[reason] ?? "no se pudo agregar"}.`,
    );
    return [added, ...failures].join(" ");
  }

  return (
    <div className="min-h-screen bg-zinc-50 font-sans text-zinc-900 antialiased">
      <header className="border-b border-zinc-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div>
            <h1 className="text-lg font-semibold tracking-tight sm:text-xl">Regalo grupal</h1>
            <p className="text-sm text-zinc-600">Lista compartida</p>
          </div>
          <a
            className={`rounded text-sm font-medium text-zinc-700 underline-offset-4 hover:text-zinc-950 hover:underline ${focus}`}
            href="/screen"
          >
            Ver pantalla
          </a>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-10">
        {!joined && (
          <section className="mx-auto mt-4 max-w-md rounded-lg border border-zinc-200 bg-white p-5 sm:p-6">
            <h2 className="text-lg font-semibold">Sumate a la lista</h2>
            <p className="mt-1 text-sm text-zinc-600">
              Proponé productos del catálogo y votá tus favoritos.
            </p>
            <form className="mt-5 flex flex-col gap-3" onSubmit={join}>
              <label className="text-sm font-medium" htmlFor="participant-name">Tu nombre</label>
              <input
                id="participant-name"
                className={inputClass}
                autoComplete="name"
                maxLength={20}
                required
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
              <button className={primaryButton} disabled={connecting}>
                {connecting ? "Conectando…" : "Ingresar"}
              </button>
            </form>
            <div className="mt-4">
              <Note text={status} />
            </div>
          </section>
        )}

        {joined && state && (
          <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_16rem]">
            <section className="min-w-0">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <Note text={status} />
                <button
                  type="button"
                  className={`min-h-9 rounded px-1 text-sm text-zinc-700 underline-offset-4 hover:text-zinc-950 hover:underline ${focus}`}
                  onClick={() => socket.current?.close()}
                >
                  Desconectar
                </button>
              </div>

              <form className="mb-4 rounded-lg border border-zinc-200 bg-white p-4" onSubmit={propose}>
                <label className="block text-sm font-medium" htmlFor="product-ids">Proponer productos</label>
                <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                  <input
                    id="product-ids"
                    className={inputClass}
                    value={idsInput}
                    onChange={(event) => setIdsInput(event.target.value)}
                    placeholder="IDs del catálogo: 1, 2, 3"
                    aria-describedby="product-ids-help"
                    required
                  />
                  <button className={primaryButton}>Proponer</button>
                </div>
                <p id="product-ids-help" className="mt-2 text-xs text-zinc-600">
                  Entre 1 y 10 IDs, separados por coma o espacio.
                </p>
              </form>
              {feedback && (
                <div className="mb-4">
                  <Note text={feedback} />
                </div>
              )}

              <h2 className="mb-3 text-base font-semibold">
                Productos propuestos{" "}
                <span className="font-normal text-zinc-600">({state.products.length})</span>
              </h2>

              {state.products.length === 0 ? (
                <div className="rounded-lg border border-dashed border-zinc-300 bg-white px-5 py-12 text-center text-sm text-zinc-600">
                  Todavía no hay productos. Proponé el primero.
                </div>
              ) : (
                <ol className="space-y-3" aria-label="Productos ordenados por votos">
                  {state.products.map((product) => {
                    const hasVoted = state.votedProductIds.includes(product.id);
                    const isOwner = state.ownedProductIds.includes(product.id);
                    return (
                      <ProductCard
                        key={product.id}
                        product={product}
                        actions={
                          <>
                            <button
                              type="button"
                              className={hasVoted ? outlineButton : `${primaryButton} min-h-10`}
                              aria-pressed={hasVoted}
                              onClick={() => send({ type: hasVoted ? "unvote" : "vote", productId: product.id })}
                            >
                              {hasVoted ? "Retirar mi voto" : "Votar"}
                            </button>
                            {isOwner && (
                              <button
                                type="button"
                                className={`inline-flex min-h-10 items-center rounded-md px-3 text-sm font-medium text-red-700 hover:bg-red-50 ${focus}`}
                                onClick={() => send({ type: "remove", productId: product.id })}
                              >
                                Quitar
                              </button>
                            )}
                          </>
                        }
                      />
                    );
                  })}
                </ol>
              )}
            </section>

            <aside className="h-fit rounded-lg border border-zinc-200 bg-white p-4 lg:sticky lg:top-6">
              <h2 className="text-sm font-semibold">
                Conectados <span className="font-normal text-zinc-600">({state.participants.length})</span>
              </h2>
              <ul className="mt-3 space-y-2">
                {state.participants.map((participant) => (
                  <li key={participant} className="flex items-center gap-2 text-sm text-zinc-800">
                    <span className="size-2 rounded-full bg-emerald-600" aria-hidden="true" />
                    {participant}
                  </li>
                ))}
              </ul>
            </aside>
          </div>
        )}
      </main>
    </div>
  );
}
