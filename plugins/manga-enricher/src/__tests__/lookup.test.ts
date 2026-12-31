import { pickCanonicalTitle, searchForManga } from "../lookup";
import { fetchSeries, searchSeries } from "../mangaupdates/api";
import type { MUSeries } from "../mangaupdates/types";
import { kodanshaScraper } from "../publishers/kodansha";
import { sevenseasScraper } from "../publishers/sevenseas";
import { vizScraper } from "../publishers/viz";
import { yenpressScraper } from "../publishers/yenpress";
import type { SearchContext } from "@shisho/plugin-sdk";
import { describe, expect, it, vi } from "vitest";

vi.mock("../mangaupdates/api", () => ({
  searchSeries: vi.fn(),
  fetchSeries: vi.fn(),
}));

vi.mock("../publishers/viz", () => ({
  vizScraper: {
    name: "Viz Media",
    matchPublisher: vi.fn(),
    searchVolume: vi.fn(),
  },
}));

vi.mock("../publishers/kodansha", () => ({
  kodanshaScraper: {
    name: "Kodansha USA",
    matchPublisher: vi.fn(),
    searchVolume: vi.fn(),
  },
}));

vi.mock("../publishers/yenpress", () => ({
  yenpressScraper: {
    name: "Yen Press",
    matchPublisher: vi.fn(),
    searchVolume: vi.fn(),
  },
}));

vi.mock("../publishers/sevenseas", () => ({
  sevenseasScraper: {
    name: "Seven Seas Entertainment",
    matchPublisher: vi.fn(),
    searchVolume: vi.fn(),
  },
}));

const mockedSearchSeries = vi.mocked(searchSeries);
const mockedFetchSeries = vi.mocked(fetchSeries);
const mockedVizMatch = vi.mocked(vizScraper.matchPublisher);
const mockedVizSearch = vi.mocked(vizScraper.searchVolume);
const mockedKodanshaMatch = vi.mocked(kodanshaScraper.matchPublisher);
const mockedKodanshaSearch = vi.mocked(kodanshaScraper.searchVolume);
const mockedYenpressMatch = vi.mocked(yenpressScraper.matchPublisher);
const mockedYenpressSearch = vi.mocked(yenpressScraper.searchVolume);
const mockedSevenSeasMatch = vi.mocked(sevenseasScraper.matchPublisher);
const mockedSevenSeasSearch = vi.mocked(sevenseasScraper.searchVolume);

function makeContext(overrides: Partial<SearchContext> = {}): SearchContext {
  return { query: "", ...overrides };
}

const onePieceSeries: MUSeries = {
  series_id: 55099564912,
  title: "One Piece",
  url: "https://www.mangaupdates.com/series/pb8uwds/one-piece",
  description: "From Viz: As a child, Monkey D. Luffy...",
  authors: [{ name: "ODA Eiichiro", type: "Author" }],
  genres: [{ genre: "Action" }, { genre: "Shounen" }],
  publishers: [{ publisher_name: "VIZ Media", type: "English" }],
  status: "114 Volumes (Ongoing)",
};

function setupDefaultMocks() {
  mockedSearchSeries.mockReturnValue(null);
  mockedFetchSeries.mockReturnValue(null);
  mockedVizMatch.mockImplementation((p: string) => /viz/i.test(p));
  mockedVizSearch.mockReturnValue(null);
  mockedKodanshaMatch.mockImplementation((p: string) => /kodansha/i.test(p));
  mockedKodanshaSearch.mockReturnValue(null);
  mockedYenpressMatch.mockImplementation((p: string) => /yen press/i.test(p));
  mockedYenpressSearch.mockReturnValue(null);
  mockedSevenSeasMatch.mockImplementation((p: string) => /seven seas/i.test(p));
  mockedSevenSeasSearch.mockReturnValue(null);
}

describe("searchForManga", () => {
  describe("Tier 1: mangaupdates_series ID lookup", () => {
    it("fetches the series directly when identifier is present", () => {
      setupDefaultMocks();
      mockedFetchSeries.mockReturnValue(onePieceSeries);

      const context = makeContext({
        query: "One Piece v01.cbz",
        identifiers: [{ type: "mangaupdates_series", value: "55099564912" }],
      });

      const results = searchForManga(context);

      expect(mockedFetchSeries).toHaveBeenCalledWith(55099564912);
      expect(mockedSearchSeries).not.toHaveBeenCalled();
      expect(results).toHaveLength(1);
      expect(results[0].confidence).toBe(1.0);
      expect(results[0].title).toBe("One Piece v1");
      expect(results[0].series).toBe("One Piece");
      expect(results[0].seriesNumber).toBe(1);
    });

    it("returns empty when ID lookup fails", () => {
      setupDefaultMocks();
      const context = makeContext({
        query: "One Piece",
        identifiers: [{ type: "mangaupdates_series", value: "999" }],
      });
      expect(searchForManga(context)).toEqual([]);
    });

    it("rejects identifier values that aren't pure decimal digits", () => {
      // parseInt("123abc") silently returns 123; we must not route that
      // to a real series lookup even if the host's manifest pattern fails
      // to reject it upstream.
      setupDefaultMocks();
      const context = makeContext({
        query: "One Piece",
        identifiers: [{ type: "mangaupdates_series", value: "123abc" }],
      });
      expect(searchForManga(context)).toEqual([]);
      expect(mockedFetchSeries).not.toHaveBeenCalled();
    });
  });

  describe("Tier 2: title search", () => {
    it("searches MangaUpdates with the parsed series title", () => {
      setupDefaultMocks();
      mockedSearchSeries.mockReturnValue([onePieceSeries]);
      mockedFetchSeries.mockReturnValue(onePieceSeries);

      const context = makeContext({ query: "One Piece v01 (2010).cbz" });
      searchForManga(context);

      expect(mockedSearchSeries).toHaveBeenCalledWith("One Piece");
    });

    it("returns empty when search yields no results", () => {
      setupDefaultMocks();
      mockedSearchSeries.mockReturnValue([]);

      const context = makeContext({ query: "Unknown Series v01.cbz" });
      expect(searchForManga(context)).toEqual([]);
    });

    it("keeps loosely-matching results with low confidence", () => {
      setupDefaultMocks();
      mockedSearchSeries.mockReturnValue([
        { ...onePieceSeries, title: "A Totally Different Long Title Here" },
      ]);
      mockedFetchSeries.mockReturnValue({
        ...onePieceSeries,
        title: "A Totally Different Long Title Here",
      });

      const context = makeContext({ query: "One Piece v01.cbz" });
      const results = searchForManga(context);
      expect(results).toHaveLength(1);
      expect(results[0].confidence).toBeLessThan(0.5);
    });

    it("gives high confidence when query matches title ignoring subtitle", () => {
      setupDefaultMocks();
      const withSubtitle: MUSeries = {
        ...onePieceSeries,
        title: "Yesteryear: A GMA Book Club Pick",
      };
      mockedSearchSeries.mockReturnValue([withSubtitle]);
      mockedFetchSeries.mockReturnValue(withSubtitle);

      const context = makeContext({ query: "Yesteryear v01.cbz" });
      const results = searchForManga(context);
      expect(results).toHaveLength(1);
      expect(results[0].confidence).toBe(1.0);
    });

    it("computes confidence from Levenshtein distance", () => {
      setupDefaultMocks();
      mockedSearchSeries.mockReturnValue([onePieceSeries]);
      mockedFetchSeries.mockReturnValue(onePieceSeries);

      const context = makeContext({ query: "One Piece v01.cbz" });
      const results = searchForManga(context);
      expect(results).toHaveLength(1);
      expect(results[0].confidence).toBe(1.0);
    });

    it("sets seriesNumber from the parsed volume number", () => {
      setupDefaultMocks();
      mockedSearchSeries.mockReturnValue([onePieceSeries]);
      mockedFetchSeries.mockReturnValue(onePieceSeries);

      const context = makeContext({ query: "One Piece v07.cbz" });
      const results = searchForManga(context);
      expect(results[0].seriesNumber).toBe(7);
      // Title uses the standardized v{N} format.
      expect(results[0].title).toBe("One Piece v7");
    });

    it("does not zero-pad volume numbers in the title", () => {
      // Shisho titles carry no padding and sort by number value, so the
      // title matches what Shisho's own CBZ filename parser produces.
      setupDefaultMocks();
      mockedSearchSeries.mockReturnValue([onePieceSeries]);
      mockedFetchSeries.mockReturnValue(onePieceSeries);

      const contextPadded = makeContext({ query: "One Piece v001.cbz" });
      expect(searchForManga(contextPadded)[0].title).toBe("One Piece v1");

      const contextTwoDigit = makeContext({ query: "One Piece v42.cbz" });
      expect(searchForManga(contextTwoDigit)[0].title).toBe("One Piece v42");

      const contextThreeDigit = makeContext({ query: "One Piece v103.cbz" });
      expect(searchForManga(contextThreeDigit)[0].title).toBe("One Piece v103");
    });

    it("keeps four-digit-or-longer volume numbers whole", () => {
      setupDefaultMocks();
      mockedSearchSeries.mockReturnValue([onePieceSeries]);
      mockedFetchSeries.mockReturnValue(onePieceSeries);

      const context = makeContext({
        query: "One Piece v1000.cbz",
      });
      // Volume parser only matches 2-3 digit bare numbers, but v<digits>
      // has no such limit.
      const results = searchForManga(context);
      expect(results[0].seriesNumber).toBe(1000);
      expect(results[0].title).toBe("One Piece v1000");
    });

    it("retries with the prefix when the full title yields nothing", () => {
      setupDefaultMocks();
      const demonSlayerSeries: MUSeries = {
        ...onePieceSeries,
        series_id: 456,
        title: "Kimetsu no Yaiba",
        associated: [
          { title: "Demon Slayer" },
          { title: "Demon Slayer: Kimetsu no Yaiba" },
        ],
      };
      mockedSearchSeries
        .mockReturnValueOnce([]) // full title: no results
        .mockReturnValueOnce([demonSlayerSeries]); // prefix: match
      mockedFetchSeries.mockReturnValue(demonSlayerSeries);

      const context = makeContext({
        query: "Demon Slayer - Kimetsu no Yaiba v01.cbz",
      });
      const results = searchForManga(context);

      expect(mockedSearchSeries).toHaveBeenNthCalledWith(
        1,
        "Demon Slayer - Kimetsu no Yaiba",
      );
      expect(mockedSearchSeries).toHaveBeenNthCalledWith(2, "Demon Slayer");
      expect(results.length).toBeGreaterThan(0);
      // The canonical associated title "Demon Slayer: Kimetsu no Yaiba"
      // is closest to the query and wins for display.
      expect(results[0].series).toBe("Demon Slayer: Kimetsu no Yaiba");
      expect(results[0].title).toBe("Demon Slayer: Kimetsu no Yaiba v1");
    });

    it("scores candidates against associated titles, not just the primary", () => {
      // MangaUpdates search results don't include associated titles, so
      // candidates whose primary title doesn't match the query must still
      // score correctly once the full series record (with its associated
      // titles) is fetched.
      setupDefaultMocks();
      const searchResult: MUSeries = {
        series_id: 999,
        title: "Shingeki no Kyojin", // primary title doesn't match "Attack on Titan"
      };
      const fullSeries: MUSeries = {
        ...searchResult,
        title: "Shingeki no Kyojin",
        associated: [{ title: "Attack on Titan" }, { title: "進撃の巨人" }],
        publishers: [{ publisher_name: "Kodansha USA", type: "English" }],
      };
      mockedSearchSeries.mockReturnValue([searchResult]);
      mockedFetchSeries.mockReturnValue(fullSeries);

      const context = makeContext({ query: "Attack on Titan v01.cbz" });
      const results = searchForManga(context);

      expect(mockedFetchSeries).toHaveBeenCalledWith(999);
      expect(results).toHaveLength(1);
      expect(results[0].seriesNumber).toBe(1);
      // Exact match on an associated title should score 1.0, not just
      // clear the old substring floor.
      expect(results[0].confidence).toBe(1.0);
    });

    it("matches via substring when the query is contained in the candidate title", () => {
      // The reported confidence should reflect the BEST-matching title
      // across primary + associated (not just the primary). Here the
      // associated title "365 Days to the Wedding" is a perfect match
      // for the query, so confidence is 1.0 rather than the ~0.77 the
      // primary-only substring scoring would produce.
      setupDefaultMocks();
      const jp365Series: MUSeries = {
        ...onePieceSeries,
        series_id: 31582516596,
        title: "Kekkon Suru tte, Hontou desu ka: 365 Days To The Wedding",
        associated: [
          { title: "365 Days to the Wedding" },
          { title: "Are You Really Getting Married?: 365 Days to the Wedding" },
          { title: "結婚するって、本当ですか" },
        ],
      };
      mockedSearchSeries.mockReturnValue([jp365Series]);
      mockedFetchSeries.mockReturnValue(jp365Series);

      const context = makeContext({ query: "365 Days to the Wedding v01.cbz" });
      const results = searchForManga(context);

      expect(results).toHaveLength(1);
      // Display title snaps to the canonical MU associated title.
      expect(results[0].title).toBe("365 Days to the Wedding v1");
      expect(results[0].series).toBe("365 Days to the Wedding");
      expect(results[0].seriesNumber).toBe(1);
      // Confidence comes from the exact-match associated title, not
      // the partial-substring primary — must be 1.0, not ~0.77.
      expect(results[0].confidence).toBe(1.0);
    });
  });

  describe("publisher scraping", () => {
    const vizVolumeData = {
      title: "One Piece, Vol. 1",
      description: "Full per-volume synopsis.",
      isbn13: "9781569319017",
      releaseDate: "2003-06-01T00:00:00Z",
      imprint: "Shonen Jump",
      url: "https://www.viz.com/manga-books/manga/one-piece-volume-1-0/product/139",
    };

    it("routes to Viz when the English publisher is Viz Media", () => {
      setupDefaultMocks();
      mockedSearchSeries.mockReturnValue([onePieceSeries]);
      mockedFetchSeries.mockReturnValue(onePieceSeries);
      mockedVizSearch.mockReturnValue(vizVolumeData);

      const context = makeContext({ query: "One Piece v01.cbz" });
      const results = searchForManga(context);

      expect(mockedVizSearch).toHaveBeenCalledWith("One Piece", 1, undefined);
      expect(mockedKodanshaSearch).not.toHaveBeenCalled();
      expect(results[0].description).toBe("Full per-volume synopsis.");
      expect(results[0].releaseDate).toBe("2003-06-01T00:00:00Z");
      expect(results[0].url).toBe(vizVolumeData.url);
      // When an imprint is available, it becomes the publisher (more specific).
      expect(results[0].publisher).toBe("Shonen Jump");
      // ISBN identifier is merged in addition to mangaupdates_series.
      expect(results[0].identifiers).toEqual(
        expect.arrayContaining([
          { type: "mangaupdates_series", value: "55099564912" },
          { type: "isbn_13", value: "9781569319017" },
        ]),
      );
    });

    it("treats a throwing scraper as a miss and still returns MU-level metadata", () => {
      // A scraper that throws (e.g., shisho.http.fetch blew up on anti-bot
      // protection, or the DOM parser choked) must NOT kill the whole
      // search. findVolumeData catches the throw, logs a warning, and
      // falls through to return the MU-derived metadata — the user sees
      // series-level info even when per-volume scraping fails.
      setupDefaultMocks();
      const series: MUSeries = {
        ...onePieceSeries,
        title: "365 Days to the Wedding",
        publishers: [
          {
            publisher_name: "Seven Seas",
            type: "English",
            notes: "11 Volumes; Complete",
          },
        ],
      };
      mockedSearchSeries.mockReturnValue([series]);
      mockedFetchSeries.mockReturnValue(series);
      mockedSevenSeasSearch.mockImplementation(() => {
        throw new Error("fetch: blocked by anti-bot");
      });

      const context = makeContext({
        query: "365 Days to the Wedding v01.cbz",
      });
      const results = searchForManga(context);

      // The search MUST still return the candidate. The user's report was
      // that "nothing comes back" when volumeNumber is set — this test is
      // the regression guard for that.
      expect(results).toHaveLength(1);
      expect(results[0].series).toBe("365 Days to the Wedding");
      expect(results[0].seriesNumber).toBe(1);
      // Per-volume scrape failed, so publisher stays as MU's English entry
      // rather than the scraper's canonical name.
      expect(results[0].publisher).toBe("Seven Seas");
    });

    it("sets publisher to the successful scraper, not MU's first English entry", () => {
      // MU lists INKR first and Kodansha Comics second for some series.
      // INKR has no scraper; Kodansha does. The final publisher must be
      // the scraper we actually used, not INKR.
      setupDefaultMocks();
      const series: MUSeries = {
        ...onePieceSeries,
        title: "Wotakoi",
        publishers: [
          { publisher_name: "INKR", type: "English" },
          {
            publisher_name: "Kodansha Comics",
            type: "English",
            notes: "6 2-in-1 Omnibuses - Complete",
          },
        ],
      };
      mockedSearchSeries.mockReturnValue([series]);
      mockedFetchSeries.mockReturnValue(series);
      mockedKodanshaSearch.mockReturnValue({ description: "synopsis" });

      const context = makeContext({ query: "Wotakoi v01.cbz" });
      const results = searchForManga(context);

      expect(mockedKodanshaSearch).toHaveBeenCalled();
      expect(results[0].publisher).toBe("Kodansha USA");
    });

    it("overrides the MU series cover with the publisher's per-volume cover", () => {
      // The series-level MU cover is set by seriesToMetadata; the per-
      // volume publisher cover should win in the merged result.
      setupDefaultMocks();
      const withMuCover: MUSeries = {
        ...onePieceSeries,
        image: {
          url: {
            original: "https://cdn.mangaupdates.com/image/i517997.jpg",
          },
        },
      };
      mockedSearchSeries.mockReturnValue([withMuCover]);
      mockedFetchSeries.mockReturnValue(withMuCover);
      mockedVizSearch.mockReturnValue({
        ...vizVolumeData,
        coverUrl:
          "https://dw9to29mmj727.cloudfront.net/products/1569319014.jpg",
      });

      const context = makeContext({ query: "One Piece v01.cbz" });
      const results = searchForManga(context);

      expect(results[0].coverUrl).toBe(
        "https://dw9to29mmj727.cloudfront.net/products/1569319014.jpg",
      );
    });

    it("keeps the MU series cover when the publisher scraper has no cover", () => {
      setupDefaultMocks();
      const withMuCover: MUSeries = {
        ...onePieceSeries,
        image: {
          url: { original: "https://cdn.mangaupdates.com/image/i517997.jpg" },
        },
      };
      mockedSearchSeries.mockReturnValue([withMuCover]);
      mockedFetchSeries.mockReturnValue(withMuCover);
      // vizVolumeData has no coverUrl
      mockedVizSearch.mockReturnValue(vizVolumeData);

      const context = makeContext({ query: "One Piece v01.cbz" });
      const results = searchForManga(context);

      expect(results[0].coverUrl).toBe(
        "https://cdn.mangaupdates.com/image/i517997.jpg",
      );
    });

    it("routes to Kodansha when the English publisher is Kodansha USA", () => {
      setupDefaultMocks();
      const aotSeries: MUSeries = {
        ...onePieceSeries,
        series_id: 123,
        title: "Attack on Titan",
        publishers: [{ publisher_name: "Kodansha USA", type: "English" }],
      };
      mockedSearchSeries.mockReturnValue([aotSeries]);
      mockedFetchSeries.mockReturnValue(aotSeries);
      mockedKodanshaSearch.mockReturnValue({
        description: "Kodansha synopsis.",
        isbn13: "9781612620244",
      });

      const context = makeContext({ query: "Attack on Titan v01.cbz" });
      const results = searchForManga(context);

      expect(mockedKodanshaSearch).toHaveBeenCalledWith(
        "Attack on Titan",
        1,
        undefined,
      );
      expect(mockedVizSearch).not.toHaveBeenCalled();
      expect(results[0].description).toBe("Kodansha synopsis.");
    });

    it("skips scraping entirely when the publisher has no matching scraper", () => {
      // The MU publisher has no scraper registered for it. Rather than
      // wastefully pinging every scraper, we should return series-level
      // metadata only.
      setupDefaultMocks();
      const orphanSeries: MUSeries = {
        ...onePieceSeries,
        publishers: [{ publisher_name: "Square Enix Manga", type: "English" }],
      };
      mockedSearchSeries.mockReturnValue([orphanSeries]);
      mockedFetchSeries.mockReturnValue(orphanSeries);

      const context = makeContext({ query: "One Piece v01.cbz" });
      const results = searchForManga(context);

      expect(mockedVizSearch).not.toHaveBeenCalled();
      expect(mockedKodanshaSearch).not.toHaveBeenCalled();
      expect(mockedYenpressSearch).not.toHaveBeenCalled();
      expect(results).toHaveLength(1);
      expect(results[0].title).toBe("One Piece v1");
      expect(results[0].series).toBe("One Piece");
      // No per-volume scrape happened, but series-level fields are still
      // returned (including the English publisher picked from MU).
      expect(results[0].publisher).toBe("Square Enix Manga");
    });

    it("routes Yen Press publishers to the Yen Press scraper", () => {
      setupDefaultMocks();
      const yenPressSeries: MUSeries = {
        ...onePieceSeries,
        publishers: [{ publisher_name: "Yen Press", type: "English" }],
      };
      mockedSearchSeries.mockReturnValue([yenPressSeries]);
      mockedFetchSeries.mockReturnValue(yenPressSeries);
      mockedYenpressSearch.mockReturnValue({
        url: "https://yenpress.com/titles/x",
        description: "Yen Press synopsis.",
        isbn13: "9781234567890",
      });

      const context = makeContext({ query: "One Piece v01.cbz" });
      const results = searchForManga(context);

      expect(mockedYenpressSearch).toHaveBeenCalledWith(
        "One Piece",
        1,
        undefined,
      );
      expect(mockedVizSearch).not.toHaveBeenCalled();
      expect(mockedKodanshaSearch).not.toHaveBeenCalled();
      expect(results[0].publisher).toBe("Yen Press");
      expect(results[0].description).toBe("Yen Press synopsis.");
    });

    it("skips defunct and expired publishers", () => {
      // MangaUpdates lists Fruits Basket with three English publishers.
      // Chuang Yi and TokyoPop are marked Defunct/Expired and should be
      // skipped entirely — only Yen Press is considered live. Yen Press
      // is the only live publisher, so the Yen Press scraper is the only
      // one called; Viz and Kodansha are never tried.
      setupDefaultMocks();
      const fruitsBasket: MUSeries = {
        ...onePieceSeries,
        title: "Fruits Basket",
        publishers: [
          {
            publisher_name: "Chuang Yi",
            type: "English",
            notes: "Defunct / 23 Vols - Complete",
          },
          {
            publisher_name: "TokyoPop",
            type: "English",
            notes: "Expired / 23 Vols - Complete",
          },
          {
            publisher_name: "Yen Press",
            type: "English",
            notes: "12 Collector's Edition Vols - Complete",
          },
        ],
      };
      mockedSearchSeries.mockReturnValue([fruitsBasket]);
      mockedFetchSeries.mockReturnValue(fruitsBasket);

      const context = makeContext({ query: "Fruits Basket v01.cbz" });
      searchForManga(context);

      expect(mockedVizSearch).not.toHaveBeenCalled();
      expect(mockedKodanshaSearch).not.toHaveBeenCalled();
      expect(mockedYenpressSearch).toHaveBeenCalledTimes(1);
    });

    it("does not speculatively scrape when there is no English publisher", () => {
      // Without any English publisher info, scraping would just produce
      // 404 noise — we have no routing data and the series isn't
      // licensed in English. Return series-level metadata only.
      setupDefaultMocks();
      const orphanSeries: MUSeries = {
        ...onePieceSeries,
        publishers: [{ publisher_name: "Shueisha", type: "Original" }],
      };
      mockedSearchSeries.mockReturnValue([orphanSeries]);
      mockedFetchSeries.mockReturnValue(orphanSeries);

      const context = makeContext({ query: "One Piece v01.cbz" });
      const results = searchForManga(context);

      expect(mockedVizSearch).not.toHaveBeenCalled();
      expect(mockedKodanshaSearch).not.toHaveBeenCalled();
      expect(results).toHaveLength(1);
      expect(results[0].title).toBe("One Piece v1");
    });

    it("uses the parsed query title for the scraper, not MU's primary", () => {
      // MU often lists Japanese romaji as the primary title with the
      // English name as an associated title. The publisher site uses the
      // English slug, so the scraper must receive the English title —
      // which is what the user's filename has.
      setupDefaultMocks();
      const sweatAndSoap: MUSeries = {
        ...onePieceSeries,
        series_id: 42,
        title: "Ase to Sekken",
        associated: [{ title: "Sweat and Soap" }],
        publishers: [{ publisher_name: "Kodansha USA", type: "English" }],
      };
      mockedSearchSeries.mockReturnValue([sweatAndSoap]);
      mockedFetchSeries.mockReturnValue(sweatAndSoap);
      mockedKodanshaSearch.mockReturnValue({
        description: "English synopsis.",
      });

      const context = makeContext({ query: "Sweat and Soap v01.cbz" });
      const results = searchForManga(context);

      // The scraper must receive "Sweat and Soap" (the user's title),
      // NOT "Ase to Sekken" (MU's primary).
      expect(mockedKodanshaSearch).toHaveBeenCalledWith(
        "Sweat and Soap",
        1,
        undefined,
      );
      // Display fields should show the English title, not the romaji,
      // and use the standardized v{N} volume format.
      expect(results[0].title).toBe("Sweat and Soap v1");
      expect(results[0].series).toBe("Sweat and Soap");
    });

    it("filters out Doujinshi candidates from search results", () => {
      // Doujinshi clutter substring matches ("Fruits Basket" matches
      // "Fruits Basket dj - Gift") and have no licensed English publisher.
      setupDefaultMocks();
      const mainSeries: MUSeries = {
        ...onePieceSeries,
        series_id: 100,
        title: "Fruits Basket",
        type: "Manga",
        publishers: [
          {
            publisher_name: "Yen Press",
            type: "English",
            notes: "12 Vols",
          },
        ],
      };
      const djGift: MUSeries = {
        ...onePieceSeries,
        series_id: 200,
        title: "Fruits Basket dj - Gift",
        type: "Doujinshi",
      };
      const djApple: MUSeries = {
        ...onePieceSeries,
        series_id: 201,
        title: "Fruits Basket dj - Apple",
        type: "Doujinshi",
      };
      mockedSearchSeries.mockReturnValue([djGift, mainSeries, djApple]);
      mockedFetchSeries.mockImplementation((id: number) => {
        if (id === 100) return mainSeries;
        if (id === 200) return djGift;
        if (id === 201) return djApple;
        return null;
      });

      const context = makeContext({ query: "Fruits Basket v01.cbz" });
      const results = searchForManga(context);

      // Only the main series survives.
      expect(results).toHaveLength(1);
      expect(results[0].title).toBe("Fruits Basket v1");
      // fetchSeries is only called for the non-doujinshi candidate.
      expect(mockedFetchSeries).toHaveBeenCalledWith(100);
      expect(mockedFetchSeries).not.toHaveBeenCalledWith(200);
      expect(mockedFetchSeries).not.toHaveBeenCalledWith(201);
      // No speculative scraping at all.
      expect(mockedVizSearch).not.toHaveBeenCalled();
      expect(mockedKodanshaSearch).not.toHaveBeenCalled();
    });

    it("prefers a publisher whose notes mention the parsed edition", () => {
      // Fruits Basket Collector's Edition — Yen Press notes mention
      // "Collector's Edition" and should be tried first.
      setupDefaultMocks();
      const fruitsBasket: MUSeries = {
        ...onePieceSeries,
        title: "Fruits Basket",
        publishers: [
          {
            publisher_name: "TokyoPop",
            type: "English",
            notes: "23 Vols - Complete",
          },
          {
            publisher_name: "Yen Press",
            type: "English",
            notes: "12 Collector's Edition Vols - Complete",
          },
        ],
      };
      mockedSearchSeries.mockReturnValue([fruitsBasket]);
      mockedFetchSeries.mockReturnValue(fruitsBasket);
      mockedYenpressSearch.mockReturnValue({
        url: "https://yenpress.com/titles/x",
      });

      const context = makeContext({
        query: "Fruits Basket Collector's Edition v01.cbz",
      });
      searchForManga(context);

      expect(mockedYenpressSearch).toHaveBeenCalledWith(
        "Fruits Basket",
        1,
        "Collector's Edition",
      );
    });

    it("returns series-level metadata when no scraper finds the volume", () => {
      setupDefaultMocks();
      mockedSearchSeries.mockReturnValue([onePieceSeries]);
      mockedFetchSeries.mockReturnValue(onePieceSeries);
      mockedVizSearch.mockReturnValue(null);

      const context = makeContext({ query: "One Piece v01.cbz" });
      const results = searchForManga(context);

      expect(results).toHaveLength(1);
      expect(results[0].title).toBe("One Piece v1");
      expect(results[0].seriesNumber).toBe(1);
      expect(results[0].description).toContain("Monkey D. Luffy");
    });

    it("skips scraping when no volume number could be parsed", () => {
      setupDefaultMocks();
      mockedSearchSeries.mockReturnValue([onePieceSeries]);
      mockedFetchSeries.mockReturnValue(onePieceSeries);

      const context = makeContext({ query: "One Piece" });
      const results = searchForManga(context);

      expect(mockedVizSearch).not.toHaveBeenCalled();
      expect(mockedKodanshaSearch).not.toHaveBeenCalled();
      // No volume number parsed → title falls back to the series name alone.
      expect(results[0].title).toBe("One Piece");
    });

    it("passes the edition variant to the scraper", () => {
      setupDefaultMocks();
      const fruitsBasketSeries: MUSeries = {
        ...onePieceSeries,
        series_id: 789,
        title: "Fruits Basket",
      };
      mockedSearchSeries.mockReturnValue([fruitsBasketSeries]);
      mockedFetchSeries.mockReturnValue(fruitsBasketSeries);
      mockedVizSearch.mockReturnValue(vizVolumeData);

      const context = makeContext({
        query: "Fruits Basket Collector's Edition v01 (2016).cbz",
      });
      searchForManga(context);

      expect(mockedVizSearch).toHaveBeenCalledWith(
        "Fruits Basket",
        1,
        "Collector's Edition",
      );
    });

    it("includes the edition variant in the displayed series and title", () => {
      // MU only stores the base "Fruits Basket" series — there's no
      // separate MU entry for the Collector's Edition. pickCanonicalTitle
      // returns "Fruits Basket", so the edition must be re-appended for
      // the displayed title to reflect what the user named in the file.
      setupDefaultMocks();
      const fruitsBasketSeries: MUSeries = {
        ...onePieceSeries,
        series_id: 789,
        title: "Fruits Basket",
      };
      mockedSearchSeries.mockReturnValue([fruitsBasketSeries]);
      mockedFetchSeries.mockReturnValue(fruitsBasketSeries);
      mockedVizSearch.mockReturnValue(vizVolumeData);

      const context = makeContext({
        query: "Fruits Basket Collector's Edition v01.cbz",
      });
      const results = searchForManga(context);

      expect(results[0].series).toBe("Fruits Basket Collector's Edition");
      expect(results[0].title).toBe("Fruits Basket Collector's Edition v1");
    });
  });
});

describe("pickCanonicalTitle", () => {
  function seriesWith(overrides: Partial<MUSeries>): MUSeries {
    return { series_id: 1, title: "", ...overrides };
  }

  it("returns the primary title when it matches the query exactly", () => {
    const series = seriesWith({ title: "One Piece" });
    expect(pickCanonicalTitle(series, "One Piece")).toBe("One Piece");
  });

  it("normalizes casing to MU's canonical form", () => {
    const series = seriesWith({ title: "One Piece" });
    expect(pickCanonicalTitle(series, "one piece")).toBe("One Piece");
    expect(pickCanonicalTitle(series, "ONE PIECE")).toBe("One Piece");
  });

  it("prefers an associated title over a distant primary", () => {
    // Sweat and Soap: MU primary is Japanese romaji, English is an
    // associated title. The associated should win.
    const series = seriesWith({
      title: "Ase to Sekken",
      associated: [{ title: "Sweat and Soap" }, { title: "汗と石鹸" }],
    });
    expect(pickCanonicalTitle(series, "sweat and soap")).toBe("Sweat and Soap");
  });

  it("keeps the accented spelling the user typed when folded titles tie", () => {
    const series = seriesWith({
      title: "Kijin Gentosho",
      associated: [{ title: "Kijin Gentōshō" }],
    });
    expect(pickCanonicalTitle(series, "Kijin Gentōshō")).toBe("Kijin Gentōshō");
    expect(pickCanonicalTitle(series, "Kijin Gentosho")).toBe("Kijin Gentosho");
  });

  it("keeps the typed accents even when the accented title has punctuation", () => {
    const series = seriesWith({
      title: "Pokemon Adventures",
      associated: [{ title: "Pokémon Adventures!" }],
    });
    expect(pickCanonicalTitle(series, "Pokémon Adventures")).toBe(
      "Pokémon Adventures!",
    );
  });

  it("prefers the shorter title when distances tie", () => {
    // Both match "Attack on Titan" exactly under normalization; the
    // shorter one wins.
    const series = seriesWith({
      title: "Attack on Titan",
      associated: [{ title: "Attack on Titan: Junior High" }],
    });
    expect(pickCanonicalTitle(series, "attack on titan")).toBe(
      "Attack on Titan",
    );
  });

  it("normalizes punctuation differences within the distance threshold", () => {
    // Query drops the ampersand; MU has "Sweat & Soap". Distance under
    // normalization is small, so MU's canonical form wins.
    const series = seriesWith({
      title: "Ase to Sekken",
      associated: [{ title: "Sweat & Soap" }],
    });
    expect(pickCanonicalTitle(series, "Sweat and Soap")).toBe("Sweat & Soap");
  });

  it("returns undefined for an empty query", () => {
    const series = seriesWith({ title: "One Piece" });
    expect(pickCanonicalTitle(series, "")).toBeUndefined();
  });

  it("returns undefined when the series has no titles", () => {
    const series = seriesWith({ title: "" });
    expect(pickCanonicalTitle(series, "anything")).toBeUndefined();
  });
});
