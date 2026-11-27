import { useState, type ReactNode } from "react";
import type { Product } from "../types";

type ProductCardProps = {
  product: Product;
  actions?: ReactNode;
  large?: boolean;
  /** Solo para `large` (pantalla): puesto y votos máximos para dibujar la barra. */
  rank?: number;
  maxVotes?: number;
};

function ProductImage({ src, alt, className }: { src: string; alt: string; className: string }) {
  const [failed, setFailed] = useState(false);
  return failed || !src ? (
    <div
      role="img"
      aria-label={alt}
      className={`grid shrink-0 place-items-center bg-zinc-100 text-xs text-zinc-500 ${className}`}
    >
      Sin imagen
    </div>
  ) : (
    <img
      className={`shrink-0 bg-zinc-100 object-cover ${className}`}
      src={src}
      alt={alt}
      loading="lazy"
      onError={() => setFailed(true)}
    />
  );
}

export function ProductCard({ product, actions, large = false, rank, maxVotes }: ProductCardProps) {
  const votesLabel = product.votes === 1 ? "voto" : "votos";

  if (large) {
    const leader = rank === 1 && product.votes > 0;
    const width = maxVotes ? `${(product.votes / maxVotes) * 100}%` : "0%";
    return (
      <li className="grid grid-cols-[2.25rem_3.5rem_minmax(0,1fr)_auto] items-center gap-3 py-4 sm:grid-cols-[3.5rem_5rem_minmax(0,1fr)_auto] sm:gap-6 xl:grid-cols-[5rem_7rem_minmax(0,1fr)_auto] xl:py-6">
        <span
          className={`text-center text-2xl font-semibold tabular-nums sm:text-4xl xl:text-6xl ${
            leader ? "text-emerald-800" : "text-zinc-700"
          }`}
        >
          <span className="sr-only">Puesto </span>
          {rank}
        </span>
        <ProductImage
          src={product.image}
          alt={product.title}
          className="aspect-square w-full rounded-md"
        />
        <div className="min-w-0">
          <h3
            className={`truncate text-lg text-zinc-900 sm:text-2xl xl:text-4xl ${
              leader ? "font-semibold" : "font-medium"
            }`}
          >
            {product.title}
          </h3>
          <p className="mt-1 text-sm text-zinc-700 sm:text-lg xl:text-2xl">
            <span className="tabular-nums">${product.price.toFixed(2)}</span>
            <span className="ml-4 text-zinc-600">Propuesto por {product.proposedBy}</span>
          </p>
          <div className="mt-3 h-2 rounded-full bg-zinc-100 xl:h-3" aria-hidden="true">
            <div
              className={`h-full rounded-full motion-safe:transition-[width] motion-safe:duration-500 ${
                leader ? "bg-emerald-700" : "bg-zinc-400"
              }`}
              style={{ width }}
            />
          </div>
        </div>
        <p className="min-w-[3.5rem] text-right sm:min-w-[6rem] xl:min-w-[9rem]">
          <span className="block text-3xl font-semibold tabular-nums leading-none text-zinc-900 sm:text-5xl xl:text-7xl">
            {product.votes}
          </span>
          <span className="mt-1 block text-sm text-zinc-700 xl:text-xl">{votesLabel}</span>
        </p>
      </li>
    );
  }

  return (
    <li className="flex min-w-0 gap-4 rounded-lg border border-zinc-200 bg-white p-3 sm:p-4">
      <ProductImage
        src={product.image}
        alt={product.title}
        className="size-20 rounded-md sm:size-24"
      />
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="line-clamp-2 text-sm font-medium leading-snug text-zinc-900 sm:text-base">
              {product.title}
            </h3>
            <p className="mt-0.5 text-sm tabular-nums text-zinc-600">${product.price.toFixed(2)}</p>
          </div>
          <p className="shrink-0 text-right">
            <span className="block text-2xl font-semibold tabular-nums leading-none text-zinc-900">
              {product.votes}
            </span>
            <span className="text-xs text-zinc-600">{votesLabel}</span>
          </p>
        </div>
        <p className="mt-1 text-xs text-zinc-600">Propuesto por {product.proposedBy}</p>
        {actions && <div className="mt-3 flex flex-wrap gap-2">{actions}</div>}
      </div>
    </li>
  );
}
