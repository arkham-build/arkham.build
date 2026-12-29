import * as z from "zod/mini";

export const FOLDER_ID_MAX_LENGTH = 255;
export const FOLDER_NAME_MAX_LENGTH = 255;
export const FOLDER_SYNC_DECK_FOLDERS_LIMIT = 10000;
export const FOLDER_SYNC_FOLDERS_LIMIT = 1000;

const ARCHIVE_FOLDER_ID = "archive";

export const FolderSchema = z.object({
  id: z.string().check(z.minLength(1), z.maxLength(FOLDER_ID_MAX_LENGTH)),
  name: z
    .string()
    .check(z.trim(), z.minLength(1), z.maxLength(FOLDER_NAME_MAX_LENGTH)),
  icon: z.optional(z.string().check(z.maxLength(255))),
  color: z.optional(z.string().check(z.regex(/^#[0-9a-f]{6}$/))),
  parent_id: z.optional(z.string().check(z.maxLength(FOLDER_ID_MAX_LENGTH))),
});

export type Folder = z.infer<typeof FolderSchema>;

export const FolderSyncStateSchema = z
  .object({
    folders: z
      .record(z.string().check(z.maxLength(FOLDER_ID_MAX_LENGTH)), FolderSchema)
      .check(
        z.refine(
          (value) => Object.keys(value).length <= FOLDER_SYNC_FOLDERS_LIMIT,
        ),
      ),
    deckFolders: z
      .record(
        z.string().check(z.maxLength(255)),
        z.string().check(z.maxLength(FOLDER_ID_MAX_LENGTH)),
      )
      .check(
        z.refine(
          (value) =>
            Object.keys(value).length <= FOLDER_SYNC_DECK_FOLDERS_LIMIT,
        ),
      ),
  })
  .check(
    z.superRefine(({ folders }, ctx) => {
      for (const [id, folder] of Object.entries(folders)) {
        const issue = (message: string) =>
          ctx.addIssue({ code: "custom", message, path: ["folders", id] });

        if (folder.id !== id) issue("ID must match record key");
        if (id === ARCHIVE_FOLDER_ID) {
          issue("Archive must not be a custom folder");
        }

        const { parent_id } = folder;
        if (parent_id == null || parent_id === ARCHIVE_FOLDER_ID) continue;

        if (!folders[parent_id]) {
          issue("Parent must exist");
        } else if (hasParentCycle(folders, id)) {
          issue("Parents must not cycle");
        }
      }
    }),
  );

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
  expectedRevision: z.nullable(z.uuid()),
  state: FolderSyncStateSchema,
});

export const FolderSyncResponseSchema = z.object({
  revision: z.nullable(z.uuid()),
  state: z.nullable(FolderSyncStateSchema),
});

export type FolderSyncResponse = z.infer<typeof FolderSyncResponseSchema>;
