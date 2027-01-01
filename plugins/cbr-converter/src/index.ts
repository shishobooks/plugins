import { compareEntries, pageCount } from "./compare";
import { fileName, planConversion } from "./plan";
import { reasonFor } from "./reasons";
import type {
  ConvertResult,
  InputConverterContext,
  ShishoPlugin,
} from "@shisho/plugin-sdk";

/**
 * Runs an archive call, turning an error with a code into a decline with a
 * reason for the admin. Other errors are thrown, so Shisho tries again.
 */
function orDecline<T>(
  sourcePath: string,
  fn: () => T,
): { value: T } | { declined: ConvertResult } {
  try {
    return { value: fn() };
  } catch (error) {
    const reason = reasonFor(error);
    if (reason === null) {
      throw error;
    }
    // Shisho logs the decline with the file's path and the reason, so this
    // adds only the archive's own error. The name ties it to Shisho's line
    // when a scan's declines interleave.
    shisho.log.info(
      `Couldn't read ${fileName(sourcePath)}: ${(error as Error).message}`,
    );
    return { declined: { success: false, reason } };
  }
}

function convert(ctx: InputConverterContext): ConvertResult {
  const plan = planConversion(
    ctx.sourcePath,
    shisho.fs.detectMimeType(ctx.sourcePath),
  );
  if (plan.action === "nothing") {
    return { success: false, nothingToDo: true };
  }
  if (plan.action === "decline") {
    return { success: false, reason: plan.reason };
  }

  const listed = orDecline(ctx.sourcePath, () =>
    shisho.archive.listEntries(ctx.sourcePath),
  );
  if ("declined" in listed) {
    return listed.declined;
  }
  const source = listed.value;
  if (pageCount(source) === 0) {
    return {
      success: false,
      reason:
        "This comic's archive has no page images (JPEG, PNG, GIF, or WebP), so there is nothing to read.",
    };
  }

  const pages = `${shisho.fs.tempDir()}/pages`;
  const extracted = orDecline(ctx.sourcePath, () =>
    shisho.archive.extract(ctx.sourcePath, pages),
  );
  if ("declined" in extracted) {
    return extracted.declined;
  }

  // Only the entries are copied: an archive comment, where some tools keep
  // ComicBookInfo metadata, isn't something the archive functions read.
  const targetPath = `${ctx.targetDir}/${plan.outputName}`;
  shisho.archive.createZip(pages, targetPath);

  // Every page, ComicInfo.xml, and folder must have made it, or no copy is
  // kept.
  const mismatch = compareEntries(
    source,
    shisho.archive.listEntries(targetPath),
  );
  if (mismatch !== null) {
    return {
      success: false,
      reason: `The CBZ made from this comic didn't match it (${mismatch}), so it was left unconverted.`,
    };
  }

  return { success: true, targetPath };
}

const plugin: ShishoPlugin = {
  inputConverter: { convert },
};

export default plugin;
