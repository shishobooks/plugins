/** What the converter does with one file. */
export type Plan =
  | { action: "convert"; outputName: string }
  | { action: "nothing" }
  | { action: "decline"; reason: string };

const RAR_TYPES = [
  "application/vnd.rar",
  "application/x-rar-compressed",
  "application/x-rar",
];
const ZIP_TYPE = "application/zip";

/**
 * Decides what to do with a file from its extension and the MIME type its
 * contents have:
 *
 * | Source | Contents   | Result                    |
 * | ------ | ---------- | ------------------------- |
 * | .cbr   | RAR or ZIP | `Name.cbz`                |
 * | .cbz   | RAR        | `Name (converted).cbz`    |
 * | .cbz   | ZIP        | nothing to do             |
 *
 * A .cbz that is a RAR keeps its name, so its copy needs another one.
 * Shisho leaves the "(converted)" out of the Book's title.
 */
export function planConversion(sourcePath: string, mimeType: string): Plan {
  const name = fileName(sourcePath);
  const dot = name.lastIndexOf(".");
  const base = dot > 0 ? name.substring(0, dot) : name;
  const ext = dot > 0 ? name.substring(dot + 1).toLowerCase() : "";
  const isRAR = RAR_TYPES.includes(mimeType);
  const isZIP = mimeType === ZIP_TYPE;

  if (!isRAR && !isZIP) {
    return {
      action: "decline",
      reason: `This file isn't a RAR or ZIP archive (its contents are ${mimeType}), so it can't be converted.`,
    };
  }
  if (ext === "cbz") {
    return isZIP
      ? { action: "nothing" }
      : { action: "convert", outputName: `${base} (converted).cbz` };
  }
  return { action: "convert", outputName: `${base}.cbz` };
}

/** The last part of a path: the file's name without its folders. */
export function fileName(path: string): string {
  return path.substring(path.lastIndexOf("/") + 1);
}
