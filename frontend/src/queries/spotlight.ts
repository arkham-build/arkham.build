import type { SpotlightItem } from "@arkham-build/shared";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { spotlightKeys } from "@/queries/keys";
import type { HttpClient } from "@/store/services/http-client";
import { useHttpClient } from "@/store/services/http-client.context";
import { querySpotlightItems } from "@/store/services/requests/spotlight";

export function spotlightQueryOptions(client: HttpClient) {
  return queryOptions({
    queryKey: spotlightKeys.all,
    queryFn: () => querySpotlightItems(client),
    staleTime: 5 * 60 * 1000,
  });
}

export function useSpotlightSuspenseQuery(
  placement: SpotlightItem["placement"],
) {
  const client = useHttpClient();

  return useSuspenseQuery({
    ...spotlightQueryOptions(client),
    select: (items) => items.filter((item) => item.placement === placement),
  });
}
