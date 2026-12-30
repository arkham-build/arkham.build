export const EMAIL_DELIVER_QUEUE = "email.send";
export const TASK_CLEANUP_OAUTH_CREDENTIALS_QUEUE = "oauth.cleanup-credentials";
export const TASK_INGEST_JSON_DATA_QUEUE = "ingest.json-data";
export const TASK_INGEST_ARKHAMDB_DECKLISTS_QUEUE = "ingest.arkhamdb-decklists";
export const TASK_PURGE_CLOUDFLARE_CACHE_QUEUE = "cloudflare.purge-cache";

export type PurgeCloudflareCacheJobData = {
  tags?: string[];
};

export type DeliverEmailJobData = {
  subject: string;
  text: string;
  to: string;
};

export type JobPayloadMap = {
  [EMAIL_DELIVER_QUEUE]: DeliverEmailJobData;
  [TASK_CLEANUP_OAUTH_CREDENTIALS_QUEUE]: Record<string, never>;
  [TASK_INGEST_JSON_DATA_QUEUE]: Record<string, never>;
  [TASK_INGEST_ARKHAMDB_DECKLISTS_QUEUE]: Record<string, never>;
  [TASK_PURGE_CLOUDFLARE_CACHE_QUEUE]: PurgeCloudflareCacheJobData;
};

export type JobName = keyof JobPayloadMap;
