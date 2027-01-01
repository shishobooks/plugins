import { planConversion } from "../plan";
import { describe, expect, it } from "vitest";

const RAR = "application/vnd.rar";
const ZIP = "application/zip";

describe("planConversion", () => {
  it("converts a CBR that is a RAR to a CBZ of the same name", () => {
    expect(planConversion("/library/Saga/Saga 01.cbr", RAR)).toEqual({
      action: "convert",
      outputName: "Saga 01.cbz",
    });
  });

  it("converts a CBR that is a ZIP to a CBZ of the same name", () => {
    expect(planConversion("/library/Saga/Saga 01.cbr", ZIP)).toEqual({
      action: "convert",
      outputName: "Saga 01.cbz",
    });
  });

  // Shisho puts a copy that would take the original's name beside it as
  // "Saga 01 (converted).cbz", and gives an Upload's copy a folder of its own.
  it("converts a .cbz that is a RAR to a CBZ of the same name", () => {
    expect(planConversion("/library/Saga/Saga 01.cbz", RAR)).toEqual({
      action: "convert",
      outputName: "Saga 01.cbz",
    });
  });

  it("has nothing to do for a .cbz that is a ZIP", () => {
    expect(planConversion("/library/Saga/Saga 01.cbz", ZIP)).toEqual({
      action: "nothing",
    });
  });

  it("goes by the extension whatever its case", () => {
    expect(planConversion("/library/SAGA.CBR", RAR)).toEqual({
      action: "convert",
      outputName: "SAGA.cbz",
    });
    expect(planConversion("/library/SAGA.CBZ", ZIP)).toEqual({
      action: "nothing",
    });
  });

  it("keeps dots in the name", () => {
    expect(planConversion("/library/Vol. 1.5.cbr", RAR)).toEqual({
      action: "convert",
      outputName: "Vol. 1.5.cbz",
    });
  });

  it("declines a file that is neither a RAR nor a ZIP", () => {
    const plan = planConversion("/library/Saga.cbr", "text/plain");
    expect(plan.action).toBe("decline");
  });

  it("accepts the other names a RAR is known by", () => {
    for (const mime of ["application/x-rar-compressed", "application/x-rar"]) {
      expect(planConversion("/library/Saga.cbz", mime)).toEqual({
        action: "convert",
        outputName: "Saga.cbz",
      });
    }
  });
});
