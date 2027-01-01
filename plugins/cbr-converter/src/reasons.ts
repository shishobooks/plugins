import type { ArchiveErrorCode } from "@shisho/plugin-sdk";

/**
 * Reasons for the admin, by the code of the error a shisho.archive function
 * threw. An error without a code, such as a full disk, isn't the file's
 * fault, so it has none: the plugin throws it, and Shisho tries again.
 * entry_not_found comes only from readEntry, which the plugin doesn't call.
 */
const REASONS: Record<Exclude<ArchiveErrorCode, "entry_not_found">, string> = {
  password_protected:
    "This comic's archive needs a password. Extract it with the password, pack its pages into a CBZ, and add that to the library instead.",
  multi_part:
    "This comic's archive is one part of several. Join the parts into one archive with a RAR tool, then add that to the library instead.",
  damaged:
    "This comic's archive is damaged and can't be read. Replace it with a good copy.",
  too_large:
    "This comic's archive is larger, or needs more memory to unpack, than Shisho allows. Repack its pages as a CBZ, or split it into smaller comics.",
  unsafe_entry:
    "This comic's archive holds a link, two files of one name, a file that would land outside its folder, or a name this server can't write, so it wasn't unpacked.",
  unsupported_format:
    "This file isn't a RAR or ZIP archive that Shisho can read. An archive made by a very old RAR version, or packed with an unusual compression method, can't be converted: repack its pages as a CBZ.",
};

/** Returns the reason for an archive error, or null if it has no code. */
export function reasonFor(error: unknown): string | null {
  const code = (error as { code?: unknown } | null)?.code;
  if (typeof code !== "string") {
    return null;
  }
  return REASONS[code as keyof typeof REASONS] ?? null;
}
