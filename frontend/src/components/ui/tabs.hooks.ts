import { useSearch } from "wouter";

export function useTabUrlState<T extends string>(
  defaultValue: T,
  queryKey = "tab",
) {
  const tab = new URLSearchParams(useSearch()).get(queryKey) ?? defaultValue;

  const onTabChange = (value: string) => {
    const url = new URL(window.location.href);
    url.searchParams.set(queryKey, value);
    window.history.replaceState({}, "", url.toString());
  };

  return [tab as T, onTabChange] as const;
}
