import { compareEntries, pageCount } from "../compare";
import { describe, expect, it } from "vitest";

const file = (path: string, size: number) => ({
  path,
  size,
  isDirectory: false,
});
const dir = (path: string) => ({ path, size: 0, isDirectory: true });

describe("compareEntries", () => {
  it("matches the same files and folders in any order", () => {
    const source = [
      file("ComicInfo.xml", 120),
      file("Chapter 1/001.jpg", 5000),
      file("Chapter 2/002.jpg", 6000),
      dir("Chapter 1"),
      dir("Chapter 2"),
    ];
    const output = [
      dir("Chapter 1"),
      file("Chapter 1/001.jpg", 5000),
      dir("Chapter 2"),
      file("Chapter 2/002.jpg", 6000),
      file("ComicInfo.xml", 120),
    ];
    expect(compareEntries(source, output)).toBeNull();
  });

  it("counts a folder the source only implies, as a ZIP without folder entries does", () => {
    const source = [file("Chapter 1/001.jpg", 5000)];
    const output = [dir("Chapter 1"), file("Chapter 1/001.jpg", 5000)];
    expect(compareEntries(source, output)).toBeNull();
  });

  it("ignores the archive's own root folder", () => {
    const source = [dir(""), file("001.jpg", 5000)];
    expect(compareEntries(source, [file("001.jpg", 5000)])).toBeNull();
  });

  it("matches paths written with extra slashes or dots", () => {
    const source = [
      file("Chapter 1//001.jpg", 5000),
      file("Chapter 1/./002.jpg", 6000),
    ];
    const output = [
      dir("Chapter 1"),
      file("Chapter 1/001.jpg", 5000),
      file("Chapter 1/002.jpg", 6000),
    ];
    expect(compareEntries(source, output)).toBeNull();
  });

  // A ZIP entry can be marked as a folder and still hold a page's bytes.
  // Extracting it makes an empty folder, so the page would be lost.
  it("reports a folder that holds data", () => {
    const source = [
      file("001.jpg", 5000),
      { path: "002.png", size: 6000, isDirectory: true },
    ];
    const output = [file("001.jpg", 5000), dir("002.png")];
    expect(compareEntries(source, output)).toContain("002.png");
  });

  // A malformed ZIP64 size reads as negative, and extracting skips it.
  it("reports a folder of any size but zero", () => {
    const source = [
      file("001.jpg", 5000),
      { path: "002.png", size: -1, isDirectory: true },
    ];
    const output = [file("001.jpg", 5000), dir("002.png")];
    expect(compareEntries(source, output)).toContain("002.png");
  });

  // Names in an old ZIP encoding can read as the same path and still
  // extract as two files, so one size per path would hide a missing page.
  it("reports two source entries that read as one path", () => {
    const source = [file("\ufffd.jpg", 5000), file("\ufffd.jpg", 6000)];
    const output = [file("\ufffd.jpg", 6000)];
    expect(compareEntries(source, output)).toContain("more than once");
  });

  it("keeps an empty folder", () => {
    const source = [file("001.jpg", 5000), dir("Extras")];
    expect(compareEntries(source, [file("001.jpg", 5000)])).toContain("Extras");
  });

  it("reports a missing page", () => {
    const source = [file("001.jpg", 5000), file("002.jpg", 6000)];
    expect(compareEntries(source, [file("001.jpg", 5000)])).toContain(
      "002.jpg",
    );
  });

  it("reports an extra entry", () => {
    const output = [file("001.jpg", 5000), file("extra.jpg", 10)];
    expect(compareEntries([file("001.jpg", 5000)], output)).toContain(
      "extra.jpg",
    );
  });

  it("reports a page of another size", () => {
    expect(
      compareEntries([file("001.jpg", 5000)], [file("001.jpg", 4999)]),
    ).toContain("001.jpg");
  });
});

describe("pageCount", () => {
  it("counts the images Shisho reads as pages", () => {
    expect(
      pageCount([
        file("ComicInfo.xml", 1),
        file("001.JPG", 1),
        file("002.jpeg", 1),
        file("Chapter 1/003.png", 1),
        file("004.gif", 1),
        file("005.webp", 1),
        file("notes.txt", 1),
        file("._006.jpg", 1),
        file("__MACOSX/Chapter 1/._003.png", 1),
        dir("cover.jpg"),
      ]),
    ).toBe(5);
  });
});
