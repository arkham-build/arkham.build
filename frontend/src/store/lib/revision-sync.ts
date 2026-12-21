import type { StoreState } from "../slices";
import type { RevisionSyncState } from "../slices/sync.types";

export function getInitialRevisionSyncState<
  Remote,
>(): RevisionSyncState<Remote> {
  return {
    accountId: null,
    revision: null,
    lastSyncedAt: null,
    status: "idle",
    error: null,
    conflict: null,
  };
}

export function revisionSyncStarted(
  accountId: string,
  status: "loading" | "saving",
) {
  return { accountId, status, error: null, conflict: null };
}

export function revisionSyncSucceeded(
  accountId: string,
  revision: string | null,
) {
  return {
    accountId,
    revision,
    lastSyncedAt: Date.now(),
    status: "synced" as const,
    error: null,
    conflict: null,
  };
}

export function revisionSyncFailed<Remote = never>(
  accountId: string,
  error: unknown,
  isConflictError?: (error: unknown) => error is { remote: Remote | null },
) {
  const failure = {
    accountId,
    error: error instanceof Error ? error.message : "Unknown error",
  };

  if (isConflictError?.(error)) {
    return { ...failure, status: "conflict" as const, conflict: error.remote };
  }

  return { ...failure, status: "error" as const, conflict: null };
}

export function getExpectedRevision(
  state: Pick<RevisionSyncState<unknown>, "accountId" | "revision">,
  accountId: string,
  override?: string | null,
) {
  return override !== undefined
    ? override
    : state.accountId === accountId
      ? state.revision
      : null;
}

export function isCurrentAccount(state: StoreState, accountId: string) {
  return getCurrentAccountId(state) === accountId;
}

// Tasks run in order. A task is discarded when the account changed after it was queued.
export function createAccountSaveQueue(getState: () => StoreState) {
  let tail: Promise<unknown> = Promise.resolve();

  return function enqueue(
    task: (accountId: string | undefined) => Promise<void>,
  ): Promise<void> {
    const accountId = getCurrentAccountId(getState());

    const run = async () => {
      if (getCurrentAccountId(getState()) !== accountId) return;
      await task(accountId);
    };

    const result = tail.then(run, run);
    tail = result.catch(() => {});
    return result;
  };
}

function getCurrentAccountId(state: StoreState) {
  return state.auth.status === "authenticated"
    ? state.auth.session?.account.id
    : undefined;
}
