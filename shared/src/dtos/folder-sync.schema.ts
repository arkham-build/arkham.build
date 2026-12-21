import { z } from "zod";

export const FOLDER_ID_MAX_LENGTH = 255;
export const FOLDER_NAME_MAX_LENGTH = 255;
export const FOLDER_SYNC_DECK_FOLDERS_LIMIT = 10000;
export const FOLDER_SYNC_FOLDERS_LIMIT = 1000;

const ARCHIVE_FOLDER_ID = "archive";

export const FolderSchema = z.object({
  id: z.string().min(1).max(FOLDER_ID_MAX_LENGTH),
  name: z.string().trim().min(1).max(FOLDER_NAME_MAX_LENGTH),
  icon: z.string().max(255).optional(),
  color: z
    .string()
    .regex(/^#[0-9a-f]{6}$/)
    .optional(),
  parent_id: z.string().max(FOLDER_ID_MAX_LENGTH).optional(),
});

export type Folder = z.infer<typeof FolderSchema>;

export const FolderSyncStateSchema = z
  .object({
    folders: z
      .record(z.string().max(FOLDER_ID_MAX_LENGTH), FolderSchema)
      .refine(
        (value) => Object.keys(value).length <= FOLDER_SYNC_FOLDERS_LIMIT,
      ),
    deckFolders: z
      .record(z.string().max(255), z.string().max(FOLDER_ID_MAX_LENGTH))
      .refine(
        (value) => Object.keys(value).length <= FOLDER_SYNC_DECK_FOLDERS_LIMIT,
      ),
  })
  .superRefine(({ folders }, ctx) => {
    for (const [id, folder] of Object.entries(folders)) {
      const issue = (message: string) =>
        ctx.addIssue({ code: "custom", message, path: ["folders", id] });

      if (folder.id !== id) issue("ID must match record key");
      if (id === ARCHIVE_FOLDER_ID) {
        issue("Archive must not be a custom folder");
      }

      const { parent_id } = folder;
      if (parent_id == null) continue;

      if (parent_id === ARCHIVE_FOLDER_ID) {
        issue("Parent must not be the archive");
      } else if (!folders[parent_id]) {
        issue("Parent must exist");
      } else if (hasParentCycle(folders, id)) {
        issue("Parents must not cycle");
      }
    }
  });

function hasParentCycle(folders: Record<string, Folder>, id: string) {
  const seen = new Set<string>();
  for (let current: string | undefined = id; current;) {
    if (seen.has(current)) return true;
    seen.add(current);
    current = folders[current]?.parent_id;
  }
  return false;
}

export type FolderSyncState = z.infer<typeof FolderSyncStateSchema>;

export const FolderSyncRequestSchema = z.object({
  expectedRevision: z.uuid().nullable(),
  state: FolderSyncStateSchema,
});

export type FolderSyncRequest = z.infer<typeof FolderSyncRequestSchema>;

export const FolderSyncResponseSchema = z.object({
  revision: z.uuid().nullable(),
  state: FolderSyncStateSchema.nullable(),
});

export type FolderSyncResponse = z.infer<typeof FolderSyncResponseSchema>;
