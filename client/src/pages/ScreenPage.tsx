import { useEffect, useState } from "react";
import { ProductCard } from "../components/ProductCard";
import type { RoomState } from "../types";

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <div className="text-right">
      <p className="text-4xl font-semibold tabular-nums leading-none text-zinc-900 xl:text-6xl">{value}</p>
      <p className="mt-1 text-base text-zinc-700 xl:text-xl">{label}</p>
    </div>
  );
}

export function ScreenPage() {
  const [state, setState] = useState<RoomState>({ type: "state", participants: [], products: [] });
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    const events = new EventSource("/events");
    events.addEventListener("open", () => setConnected(true));
    events.addEventListener("state", (event) => {
      setState(JSON.parse((event as MessageEvent<string>).data) as RoomState);
      setConnected(true);
    });
    events.addEventListener("error", () => setConnected(false));
    return () => events.close();
  }, []);

  /* Solo presentación: puestos (los empates comparten puesto) y totales. */
  const participantCount = state.participants.length;
  const totalVotes = state.products.reduce((sum, product) => sum + product.votes, 0);
  const maxVotes = Math.max(1, ...state.products.map((product) => product.votes));
  let previousVotes: number | null = null;
  let previousRank = 0;
  const ranks = state.products.map((product, index) => {
    const rank = product.votes === previousVotes ? previousRank : index + 1;
    previousVotes = product.votes;
    previousRank = rank;
    return rank;
  });

  return (
    <div className="min-h-screen bg-white font-sans text-zinc-900 antialiased">
      <div className="mx-auto max-w-7xl px-6 py-8 sm:px-10 xl:px-16 xl:py-12">
        <header className="flex flex-wrap items-end justify-between gap-6 border-b border-zinc-200 pb-6">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight sm:text-5xl xl:text-7xl">
              Ranking compartido
            </h1>
            <p className="mt-2 text-lg text-zinc-700 xl:text-2xl">Regalo grupal</p>
          </div>
          <div className="flex gap-8 xl:gap-14">
            <Stat
              value={participantCount}
              label={participantCount === 1 ? "participante" : "participantes"}
            />
            <Stat value={totalVotes} label={totalVotes === 1 ? "voto" : "votos"} />
          </div>
        </header>

        <p
          className={`mt-4 flex items-center gap-2 text-base xl:text-xl ${
            connected ? "text-zinc-700" : "font-medium text-amber-800"
          }`}
          role="status"
          aria-live="polite"
        >
          <span
            aria-hidden="true"
            className={`inline-block size-2.5 rounded-full ${connected ? "bg-emerald-600" : "bg-amber-600"}`}
          />
          {connected ? "En vivo" : "Conexión interrumpida. Reconectando…"}
        </p>

        {state.products.length === 0 ? (
          <div className="mt-12 rounded-lg border border-dashed border-zinc-300 px-5 py-16 text-center text-xl text-zinc-700 xl:py-24 xl:text-3xl">
            Cuando alguien proponga un producto, va a aparecer acá.
          </div>
        ) : (
          <ol className="mt-2 divide-y divide-zinc-200" aria-label="Ranking de productos">
            {state.products.map((product, index) => (
              <ProductCard
                key={product.id}
                product={product}
                large
                rank={ranks[index]}
                maxVotes={maxVotes}
              />
            ))}
          </ol>
        )}

        <footer className="mt-10">
          <a
            className="rounded text-sm text-zinc-600 underline-offset-4 hover:text-zinc-900 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
            href="/"
          >
            Vista participante
          </a>
        </footer>
      </div>
    </div>
  );
}
