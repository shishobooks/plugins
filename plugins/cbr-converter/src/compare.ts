import type { ArchiveEntry } from "@shisho/plugin-sdk";

/**
 * Reports whether an entry is a page image, by the rules Shisho uses to read
 * a CBZ's pages: a JPEG, PNG, GIF, or WebP that isn't macOS metadata.
 */
function isPageImage(path: string): boolean {
  const name = path.substring(path.lastIndexOf("/") + 1);
  if (name.startsWith(".") || path.split("/").includes("__MACOSX")) {
    return false;
  }
  return /\.(jpe?g|png|gif|webp)$/i.test(name);
}

/** Counts the page images among an archive's entries. */
export function pageCount(entries: ArchiveEntry[]): number {
  return entries.filter((e) => !e.isDirectory && isPageImage(e.path)).length;
}

/**
 * The files of a listing by path, with their sizes. An archive can hold two
 * entries of one path, and extracting it leaves one file, so each path keeps
 * every size.
 */
function files(entries: ArchiveEntry[]): Map<string, number[]> {
  const result = new Map<string, number[]>();
  for (const e of entries) {
    if (!e.isDirectory) {
      result.set(e.path, [...(result.get(e.path) ?? []), e.size]);
    }
  }
  return result;
}

/**
 * The folders of a listing: those it lists, and those its entries are in,
 * since a ZIP need not list the folders its files sit in.
 */
function folders(entries: ArchiveEntry[]): Set<string> {
  const result = new Set<string>();
  for (const e of entries) {
    const parts = e.path.split("/");
    const depth = e.isDirectory ? parts.length : parts.length - 1;
    for (let i = 1; i <= depth; i++) {
      result.add(parts.slice(0, i).join("/"));
    }
  }
  return result;
}

/**
 * Compares the entries of the source and the CBZ made from it. Every file
 * must be there with the same size, and every folder, with nothing else.
 * Returns what differs, or null when they match.
 */
export function compareEntries(
  source: ArchiveEntry[],
  output: ArchiveEntry[],
): string | null {
  const problems: string[] = [];
  const sourceFiles = files(source);
  const outputFiles = files(output);
  for (const [path, sizes] of sourceFiles) {
    const copied = outputFiles.get(path);
    if (copied === undefined) {
      problems.push(`${path} is missing`);
    } else if (copied.length !== sizes.length) {
      problems.push(
        `${path} is there ${copied.length} times instead of ${sizes.length}`,
      );
    } else if (copied.join() !== sizes.join()) {
      problems.push(
        `${path} is ${copied.join(", ")} bytes instead of ${sizes.join(", ")}`,
      );
    }
  }
  for (const path of outputFiles.keys()) {
    if (!sourceFiles.has(path)) {
      problems.push(`${path} wasn't in the original`);
    }
  }
  const sourceFolders = folders(source);
  const outputFolders = folders(output);
  for (const path of sourceFolders) {
    if (!outputFolders.has(path)) {
      problems.push(`the folder ${path} is missing`);
    }
  }
  for (const path of outputFolders) {
    if (!sourceFolders.has(path)) {
      problems.push(`the folder ${path} wasn't in the original`);
    }
  }
  return problems.length > 0 ? problems.join("; ") : null;
}
