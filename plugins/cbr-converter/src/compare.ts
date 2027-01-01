import { fileName } from "./plan";
import type { ArchiveEntry } from "@shisho/plugin-sdk";

/**
 * Reports whether an entry is a page image, by the rules Shisho uses to read
 * a CBZ's pages: a JPEG, PNG, GIF, or WebP that isn't macOS metadata.
 */
function isPageImage(path: string): boolean {
  const name = fileName(path);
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
 * An entry's path as extracting it writes it, without the empty and "."
 * parts that "a//b" and "a/./b" have. The archive's own root is "".
 */
function clean(path: string): string {
  return path
    .split("/")
    .filter((part) => part !== "" && part !== ".")
    .join("/");
}

/**
 * The files of a listing by path, with their sizes, and the paths that more
 * than one entry reads as. Extracting fails on two entries of one name, but
 * names in an old ZIP encoding can read the same and still extract apart.
 */
function files(entries: ArchiveEntry[]): {
  sizes: Map<string, number>;
  repeated: Set<string>;
} {
  const sizes = new Map<string, number>();
  const repeated = new Set<string>();
  for (const e of entries) {
    if (!e.isDirectory) {
      const path = clean(e.path);
      if (sizes.has(path)) {
        repeated.add(path);
      }
      sizes.set(path, e.size);
    }
  }
  return { sizes, repeated };
}

/**
 * The folders of a listing: those it lists, and those its entries are in,
 * since a ZIP need not list the folders its files sit in.
 */
function folders(entries: ArchiveEntry[]): Set<string> {
  const result = new Set<string>();
  for (const e of entries) {
    const parts = clean(e.path).split("/");
    const depth = e.isDirectory ? parts.length : parts.length - 1;
    for (let i = 1; i <= depth; i++) {
      result.add(parts.slice(0, i).join("/"));
    }
  }
  result.delete("");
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
  // A ZIP entry can be marked as a folder and still hold data, which
  // extracting it as a folder would drop. A malformed ZIP64 size reads as
  // negative.
  for (const e of source) {
    if (e.isDirectory && e.size !== 0) {
      problems.push(`${e.path} is a folder that holds ${e.size} bytes`);
    }
  }
  const { sizes: sourceFiles, repeated } = files(source);
  const { sizes: outputFiles } = files(output);
  for (const path of repeated) {
    problems.push(`${path} is in the original more than once`);
  }
  for (const [path, size] of sourceFiles) {
    const copied = outputFiles.get(path);
    if (copied === undefined) {
      problems.push(`${path} is missing`);
    } else if (copied !== size) {
      problems.push(`${path} is ${copied} bytes instead of ${size}`);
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
