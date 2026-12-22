import { FixtureProvider } from "./fixture";
import { MonidProvider } from "./monid";
import type { DiscoveryProvider } from "./types";

/** Live data costs money, so it is opt-in: DISCOVERY_PROVIDER=monid. */
export const providerName = () => (process.env.DISCOVERY_PROVIDER === "monid" ? "monid" : "fixture");

/** A new provider for each Discovery Run. */
export function makeProvider(): DiscoveryProvider {
  if (providerName() === "fixture") return new FixtureProvider();
  const apiKey = process.env.MONID_API_KEY;
  if (!apiKey) throw new Error("DISCOVERY_PROVIDER=monid needs MONID_API_KEY");
  const cap = Number(process.env.MONID_MAX_CENTS_PER_RUN);
  return new MonidProvider({ apiKey, maxCents: cap > 0 ? cap : undefined });
}
