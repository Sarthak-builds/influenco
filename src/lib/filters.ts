export interface Filterable {
  band: string;
  audienceCountry: string | null;
  priceHigh: number | null; // USD cents
}

export interface Filters {
  band?: string;
  country?: string;
  maxPriceCents?: number;
}

export function parseFilters(q: Record<string, string | undefined>): Filters {
  const budget = Number(q.maxPrice);
  return {
    band: q.band || undefined,
    country: q.country || undefined,
    maxPriceCents: Number.isFinite(budget) && budget > 0 ? Math.round(budget * 100) : undefined,
  };
}

export function applyFilters<T extends Filterable>(items: T[], f: Filters): T[] {
  return items.filter(
    (i) =>
      (!f.band || i.band === f.band) &&
      (!f.country || i.audienceCountry === f.country) &&
      (f.maxPriceCents === undefined || (i.priceHigh ?? Infinity) <= f.maxPriceCents),
  );
}
