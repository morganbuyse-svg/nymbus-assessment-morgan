import { emptySetup } from "./record";
import { noSourceNotice, resolveNoSource } from "./noSource";

describe("noSourceNotice", () => {
  it("criterion 17: first review not started", () => {
    expect(noSourceNotice({ reviewStarted: false, bankAvailable: true })).toEqual({
      text: "Your bank connection ended, so you'll need to connect and rate again. Your picks are safe.",
      showSample: true,
    });
  });
  it("criterion 19: started and bank offered hides sample", () => {
    const n = noSourceNotice({ reviewStarted: true, bankAvailable: true });
    expect(n.text).toBe("Your bank connection ended, so you'll need to connect and rate again. Your picks are safe.");
    expect(n.showSample).toBe(false);
  });
  it("criterion 20: started and no bank offered uses the 17 words with sample", () => {
    expect(noSourceNotice({ reviewStarted: true, bankAvailable: false })).toEqual(
      noSourceNotice({ reviewStarted: false, bankAvailable: false }),
    );
  });
  it("criterion 18: a sample record resumes silently", () => {
    expect(resolveNoSource({ ...emptySetup(), source: "sample", importDone: true })).toEqual({ action: "resume-sample" });
  });
});
