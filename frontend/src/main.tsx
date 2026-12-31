import "./styles/main.css";
import "@fontsource-variable/noto-sans/wght.css";
import "@fontsource-variable/noto-sans/wght-italic.css";
import "@fontsource-variable/noto-serif/wght.css";
import "@fontsource-variable/noto-serif/wght-italic.css";
import "./styles/icons-encounters.css";
import "./styles/icons-icon.css";

import { QueryClient } from "@tanstack/react-query";
import React from "react";
import ReactDOM from "react-dom/client";
import i18n, { changeLanguage } from "@/utils/i18n";
import App from "./app";
import { prefetchHomeHub } from "./queries/home-hub";
import { useStore } from "./store";
import { tabSync } from "./store/persist";
import {
  readStartupPreferences,
  saveStartupPreferences,
} from "./store/persist/startup-preferences";
import type { TabSyncEvent } from "./store/persist/tab-sync";
import { createHttpClient } from "./store/services/http-client";
import {
  queryCards,
  queryDataVersion,
  queryMetadata,
} from "./store/services/requests/cache";

const rootNode = document.getElementById("root");

if (!rootNode) {
  throw new Error("fatal: did not find root node in DOM.");
}

const httpClient = createHttpClient({
  apiUrl: import.meta.env.VITE_API_URL,
  onUnauthorized: () => useStore.getState().handleUnauthorized(),
});

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

const startupPreferences = readStartupPreferences();
if (startupPreferences) {
  document.documentElement.style.fontSize = `${startupPreferences.fontSize}%`;
}

if (
  window.location.pathname === "/" &&
  startupPreferences?.homeView !== "classic" &&
  new URLSearchParams(window.location.search).get("view") !== "browse"
) {
  prefetchHomeHub(queryClient, httpClient);
}

ReactDOM.createRoot(rootNode).render(
  <React.StrictMode>
    <App httpClient={httpClient} queryClient={queryClient} />
  </React.StrictMode>,
);

init().catch((err) => {
  console.error(err);
  alert(
    i18n.t("app.init_error", {
      error: (err as Error)?.message ?? "Unknown error",
    }),
  );
});

async function init() {
  const store = useStore.getState();

  await store.init(
    (locale, revision) => queryMetadata(httpClient, locale, revision),
    (locale) => queryDataVersion(httpClient, locale),
    (locale, revision) => queryCards(httpClient, locale, revision),
    {
      refresh: false,
    },
  );
  saveStartupPreferences(useStore.getState().settings);
  await store.initSession(httpClient);

  let pendingTabSync = Promise.resolve();

  const tabSyncListener = (evt: TabSyncEvent) => {
    pendingTabSync = pendingTabSync
      .then(async () => {
        const locale = evt.state.settings?.locale;
        if (locale) await changeLanguage(locale);

        useStore.setState(evt.state);
      })
      .catch((error: unknown) => {
        console.error("[tab-sync] failed to apply state:", error);
      });
  };

  tabSync.addListener(tabSyncListener);

  window.addEventListener("beforeunload", () => {
    tabSync.removeListener(tabSyncListener);
  });
}
