import type { FanMadeProject } from "@arkham-build/shared";
import {
  queryOptions,
  useQuery,
  useSuspenseQuery,
} from "@tanstack/react-query";
import { fanMadeKeys } from "@/queries/keys";
import type { HttpClient } from "@/store/services/http-client";
import { useHttpClient } from "@/store/services/http-client.context";
import {
  queryFanMadeProjectData,
  queryFanMadeProjects,
} from "@/store/services/requests/fan-made-projects";

export function fanMadeProjectsQueryOptions(client: HttpClient) {
  return queryOptions({
    queryKey: fanMadeKeys.listings(),
    queryFn: () => queryFanMadeProjects(client),
    staleTime: 5 * 60 * 1000,
  });
}

export function useFanMadeProjectsQuery() {
  return useQuery(fanMadeProjectsQueryOptions(useHttpClient()));
}

export function useFanMadeProjectsSuspenseQuery() {
  return useSuspenseQuery(fanMadeProjectsQueryOptions(useHttpClient()));
}

export function useFanMadeProjectDataQuery(bucketPath: string, enabled = true) {
  return useQuery<FanMadeProject>({
    queryKey: fanMadeKeys.project(bucketPath),
    queryFn: () => queryFanMadeProjectData(bucketPath),
    enabled,
  });
}

export function useQuickInstallQuery(
  idOrUrl: string | undefined,
  queryFn: () => Promise<unknown>,
  enabled: boolean,
) {
  return useQuery({
    queryKey: fanMadeKeys.quickInstall(idOrUrl ?? "unknown"),
    queryFn,
    enabled: enabled && idOrUrl != null,
  });
}
