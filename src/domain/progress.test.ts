import { progress } from "./progress";

const buy = (...ids: string[]) => ids.map((id) => ({ id }));

describe("progress", () => {
  it("starts at the first id with nothing done", () => {
    expect(progress({ ids: ["a", "b", "c"] }, buy("a", "b", "c"), {})).toEqual({
      done: [],
      current: "a",
      complete: false,
      position: 1,
      total: 3,
      reviewedCount: 0,
    });
  });

  it("moves to the first unrated id, counting left-out as done", () => {
    const p = progress({ ids: ["a", "b", "c"] }, buy("a", "b", "c"), { a: "left-out", c: "worth-it" });
    expect(p.done).toEqual(["a", "c"]);
    expect(p.current).toBe("b");
    expect(p.position).toBe(2);
  });

  it("counts missing ids as done and never makes one current", () => {
    const p = progress({ ids: ["gone", "b", "c"] }, buy("b", "c"), {});
    expect(p.done).toEqual(["gone"]);
    expect(p.current).toBe("b");
    expect(p.position).toBe(2);
    expect(p.reviewedCount).toBe(1);
  });

  it("completes when every present id is rated and some are missing", () => {
    const p = progress({ ids: ["a", "gone", "b"] }, buy("a", "b"), { a: "worth-it", b: "not-worth-it" });
    expect(p.complete).toBe(true);
    expect(p.current).toBeNull();
    expect(p.position).toBe(3);
    expect(p.reviewedCount).toBe(3);
  });

  it("completes when every saved id is missing", () => {
    const p = progress({ ids: ["x", "y"] }, [], {});
    expect(p).toMatchObject({ complete: true, current: null, reviewedCount: 2, total: 2 });
  });
});
