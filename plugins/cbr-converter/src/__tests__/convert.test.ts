import plugin from "../index";
import type { ArchiveEntry, ArchiveErrorCode } from "@shisho/plugin-sdk";
import { beforeEach, describe, expect, it, vi } from "vitest";

// shisho.archive and shisho.fs are mocked: the archive functions themselves
// are tested in Shisho, so these tests check what the plugin does with them.

const RAR = "application/vnd.rar";
const ZIP = "application/zip";

const comic: ArchiveEntry[] = [
  { path: "ComicInfo.xml", size: 120, isDirectory: false },
  { path: "Chapter 1/001.jpg", size: 5000, isDirectory: false },
  { path: "Chapter 1", size: 0, isDirectory: true },
];

function archiveError(
  code: ArchiveErrorCode,
  message = `failed: ${code}`,
): Error {
  return Object.assign(new Error(message), { code });
}

let listings: Record<string, ArchiveEntry[] | Error>;

beforeEach(() => {
  listings = {};
  shisho.fs.detectMimeType = vi.fn(() => RAR);
  shisho.fs.tempDir = vi.fn(() => "/tmp/work");
  shisho.archive.listEntries = vi.fn((path: string) => {
    const listing = listings[path] ?? comic;
    if (listing instanceof Error) {
      throw listing;
    }
    return listing;
  });
  shisho.archive.extract = vi.fn();
  shisho.archive.createZip = vi.fn();
  shisho.log.info = vi.fn();
  shisho.log.warn = vi.fn();
});

// Every line the plugin logs, at any level.
function logged(): string[] {
  return [
    ...vi.mocked(shisho.log.info).mock.calls,
    ...vi.mocked(shisho.log.warn).mock.calls,
  ].map(([msg]) => msg);
}

function convert(sourcePath: string) {
  return plugin.inputConverter!.convert({
    sourcePath,
    targetDir: "/tmp/target",
  });
}

describe("convert", () => {
  it("repacks a CBR's entries as a CBZ", () => {
    expect(convert("/library/Saga/Saga 01.cbr")).toEqual({
      success: true,
      targetPath: "/tmp/target/Saga 01.cbz",
    });
    expect(shisho.archive.extract).toHaveBeenCalledWith(
      "/library/Saga/Saga 01.cbr",
      "/tmp/work/pages",
    );
    expect(shisho.archive.createZip).toHaveBeenCalledWith(
      "/tmp/work/pages",
      "/tmp/target/Saga 01.cbz",
    );
    expect(shisho.archive.listEntries).toHaveBeenCalledWith(
      "/tmp/target/Saga 01.cbz",
    );
  });

  it("names the copy of a .cbz that is a RAR apart from it", () => {
    expect(convert("/library/Saga/Saga 01.cbz")).toEqual({
      success: true,
      targetPath: "/tmp/target/Saga 01 (converted).cbz",
    });
  });

  it("has nothing to do for a .cbz that is a ZIP, and reads nothing", () => {
    vi.mocked(shisho.fs.detectMimeType).mockReturnValue(ZIP);
    expect(convert("/library/Saga/Saga 01.cbz")).toEqual({
      success: false,
      nothingToDo: true,
    });
    expect(shisho.archive.listEntries).not.toHaveBeenCalled();
    expect(shisho.archive.extract).not.toHaveBeenCalled();
  });

  it("converts a .cbr that is a ZIP", () => {
    vi.mocked(shisho.fs.detectMimeType).mockReturnValue(ZIP);
    expect(convert("/library/Saga/Saga 01.cbr")).toEqual({
      success: true,
      targetPath: "/tmp/target/Saga 01.cbz",
    });
  });

  it("declines an archive with no page images", () => {
    listings["/library/Empty.cbr"] = [
      { path: "ComicInfo.xml", size: 120, isDirectory: false },
    ];
    const result = convert("/library/Empty.cbr");
    expect(result.success).toBe(false);
    expect(result.reason).toMatch(/no page images/);
    expect(shisho.archive.extract).not.toHaveBeenCalled();
  });

  it("declines when the copy's entries don't match, and keeps no copy", () => {
    listings["/tmp/target/Saga.cbz"] = [comic[0], comic[2]];
    const result = convert("/library/Saga.cbr");
    expect(result.success).toBe(false);
    expect(result.reason).toMatch(/Chapter 1/);
    expect(result.targetPath).toBeUndefined();
  });

  const declines: [string, Error, RegExp][] = [
    ["password", archiveError("password_protected"), /password/],
    ["parts", archiveError("multi_part"), /parts/],
    ["damage", archiveError("damaged", "bad header crc"), /damaged/],
    ["size", archiveError("too_large"), /larger/],
    ["links", archiveError("unsafe_entry"), /link/],
    ["format", archiveError("unsupported_format"), /RAR or ZIP/],
  ];
  for (const [name, error, reason] of declines) {
    it(`declines an archive it can't read for its ${name}, with a reason`, () => {
      listings["/library/Saga.cbr"] = error;
      const result = convert("/library/Saga.cbr");
      expect(result).toEqual({ success: false, reason: expect.any(String) });
      expect(result.reason).toMatch(reason);
    });

    it(`declines when extracting fails for its ${name}`, () => {
      vi.mocked(shisho.archive.extract).mockImplementation(() => {
        throw error;
      });
      const result = convert("/library/Saga.cbr");
      expect(result.success).toBe(false);
      expect(result.reason).toMatch(reason);
    });
  }

  // Shisho logs each conversion with the file's path and the outcome, so the
  // plugin logs only what Shisho can't know: the archive's own error. The
  // file's name ties it to Shisho's line when a scan's declines interleave.
  it("logs the archive's error with the file's name when it declines", () => {
    listings["/library/Saga/Saga 01.cbr"] = archiveError(
      "damaged",
      "bad header crc",
    );
    convert("/library/Saga/Saga 01.cbr");
    expect(logged()).toEqual(["Couldn't read Saga 01.cbr: bad header crc"]);
  });

  it("logs nothing Shisho logs itself", () => {
    convert("/library/Saga.cbr");
    listings["/tmp/target/Saga.cbz"] = [comic[0]];
    convert("/library/Saga.cbr");
    expect(logged()).toEqual([]);
  });

  it("lets an error without a code through, so Shisho tries again", () => {
    vi.mocked(shisho.archive.extract).mockImplementation(() => {
      throw new Error("no space left on device");
    });
    expect(() => convert("/library/Saga.cbr")).toThrow(/no space left/);
  });
});
