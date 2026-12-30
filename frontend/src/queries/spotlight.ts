import type { SpotlightItem } from "@arkham-build/shared";
import { useSuspenseQuery } from "@tanstack/react-query";
import { spotlightKeys } from "@/queries/keys";
import { useHttpClient } from "@/store/services/http-client.context";
import { querySpotlightItems } from "@/store/services/requests/spotlight";

export function useSpotlightSuspenseQuery(
  placement: SpotlightItem["placement"],
) {
  const client = useHttpClient();

  return useSuspenseQuery({
    queryKey: spotlightKeys.all,
    queryFn: () => querySpotlightItems(client),
    select: (items) => items.filter((item) => item.placement === placement),
  });
}
