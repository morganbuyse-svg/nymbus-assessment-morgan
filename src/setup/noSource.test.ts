import { emptySetup } from "./record";
import { resolveNoSource } from "./noSource";

describe("resolveNoSource", () => {
  it("a sample record resumes silently", () => {
    expect(resolveNoSource({ ...emptySetup(), source: "sample", importDone: true })).toEqual({ action: "resume-sample" });
  });
});
