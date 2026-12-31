import {
  keepPreviousData,
  queryOptions,
  type UseQueryResult,
  useQuery,
  useSuspenseQuery,
} from "@tanstack/react-query";
import { decklistKeys } from "@/queries/keys";
import type { HttpClient } from "@/store/services/http-client";
import { useHttpClient } from "@/store/services/http-client.context";
import { fetchArkhamDBDecklistMeta } from "@/store/services/requests/decklist-meta";
import {
  type DecklistsFiltersState,
  deckSearchQuery,
  searchDecklists,
} from "@/store/services/requests/decklists-search";

const DECKLISTS_PAGE_SIZE = 30;

type DecklistsSearchResult = Awaited<ReturnType<typeof searchDecklists>>;

export function useDecklistsSearchQuery(
  state: DecklistsFiltersState,
): UseQueryResult<DecklistsSearchResult> {
  const client = useHttpClient();
  const search = deckSearchQuery(state, DECKLISTS_PAGE_SIZE);

  return useQuery({
    placeholderData: keepPreviousData,
    queryKey: decklistKeys.search(search.toString()),
    queryFn: () => searchDecklists(client, search),
  });
}

type PopularDecklistsParams = Parameters<typeof deckSearchQuery>[0];

function popularDecklistsQueryOptions(
  client: HttpClient,
  scopeCode: string,
  params: PopularDecklistsParams,
  limit = 10,
) {
  const search = deckSearchQuery(params, limit);

  return queryOptions({
    queryKey: decklistKeys.popular(scopeCode, search.toString()),
    queryFn: () => searchDecklists(client, search),
    staleTime: 5 * 60 * 1000,
  });
}

export function usePopularDecklistsQuery(
  scopeCode: string,
  params: PopularDecklistsParams,
  enabled: boolean,
): UseQueryResult<DecklistsSearchResult> {
  const client = useHttpClient();

  return useQuery({
    ...popularDecklistsQueryOptions(client, scopeCode, params),
    enabled,
  });
}

export function homeDeckGuidesQueryOptions(
  client: HttpClient,
  cardPool: string,
  packCodes: string | undefined,
) {
  return popularDecklistsQueryOptions(
    client,
    `home-${cardPool}`,
    { filters: { packCodes } },
    7,
  );
}

export function useHomeDeckGuidesSuspenseQuery(
  cardPool: string,
  packCodes: string | undefined,
) {
  return useSuspenseQuery(
    homeDeckGuidesQueryOptions(useHttpClient(), cardPool, packCodes),
  );
}

export function useArkhamDbDecklistMetaQuery(id: number, enabled: boolean) {
  const client = useHttpClient();

  return useQuery({
    queryKey: decklistKeys.meta(id),
    queryFn: () => fetchArkhamDBDecklistMeta(client, id),
    enabled,
  });
}
