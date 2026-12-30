import type { SpotlightItem } from "@arkham-build/shared";
import type { HttpClient } from "../http-client";

export async function querySpotlightItems(
  client: HttpClient,
): Promise<SpotlightItem[]> {
  const res = await client.request("/v2/public/spotlight");
  const { data }: { data: SpotlightItem[] } = await res.json();
  return data;
}
