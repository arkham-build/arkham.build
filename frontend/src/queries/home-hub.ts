import type { QueryClient } from "@tanstack/react-query";
import type { HttpClient } from "@/store/services/http-client";
import { homeDeckGuidesQueryOptions } from "./decklists";
import { fanMadeProjectsQueryOptions } from "./fan-made";
import { spotlightQueryOptions } from "./spotlight";

// Starts the home hub requests before the store is ready.
// The legacy card pool has no pack codes, so its key does not need metadata.
export function prefetchHomeHub(queryClient: QueryClient, client: HttpClient) {
  const ignoreError = () => {};

  queryClient.query(spotlightQueryOptions(client)).catch(ignoreError);
  queryClient.query(fanMadeProjectsQueryOptions(client)).catch(ignoreError);
  queryClient
    .query(homeDeckGuidesQueryOptions(client, "legacy", undefined))
    .catch(ignoreError);
}
