import { describe, expect, it } from "vitest";

import { findViolations, main } from "./check-commit-msg.mjs";

describe("findViolations", () => {
  it("accepts a normal commit message", () => {
    expect(findViolations("feat(transfers): send money\n\n- one key per form render\n")).toEqual(
      [],
    );
  });

  it.each([
    ["Co-Authored-By: Someone <a@b.c>", "co-authored-by"],
    ["Generated with some tool", "generated with"],
    ["written by CLAUDE", "claude"],
    ["thanks Anthropic", "anthropic"],
  ])("rejects %j", (line, pattern) => {
    expect(findViolations(`chore(repo): tidy\n\n${line}\n`)).toEqual([pattern]);
  });

  it("ignores git comment lines", () => {
    expect(findViolations("chore(repo): tidy\n# Co-Authored-By: ignored\n")).toEqual([]);
  });

  it("checks every line, also with CRLF line endings", () => {
    expect(findViolations("chore(repo): tidy\r\n\r\nco-authored-by: x\r\n")).toEqual([
      "co-authored-by",
    ]);
  });
});

describe("main", () => {
  it("checks a PR title passed with --text", () => {
    expect(main(["--text", "feat(ui): add theme (W0-T5)"])).toBe(0);
    expect(main(["--text", "feat(ui): add theme, Generated with x"])).toBe(1);
  });

  it("returns 2 on bad usage", () => {
    expect(main([])).toBe(2);
  });
});
