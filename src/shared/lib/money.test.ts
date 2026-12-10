import { describe, expect, it } from "vitest";

import { formatAmount, formatMoney, isNegativeAmount } from "./money";

describe("formatAmount", () => {
  it.each([
    ["0.00", "0.00"],
    ["2.00", "2.00"],
    ["10.00", "10.00"],
    ["999.99", "999.99"],
    ["1000.00", "1,000.00"],
    ["1030.00", "1,030.00"],
    ["2500.00", "2,500.00"],
    ["1234567.89", "1,234,567.89"],
    ["007.50", "7.50"],
  ])("formats %s as %s", (input, expected) => {
    expect(formatAmount(input)).toBe(expected);
  });

  it("keeps the minus sign on negative amounts", () => {
    expect(formatAmount("-103.00")).toBe("-103.00");
    expect(formatAmount("-1030.00")).toBe("-1,030.00");
  });

  it("does not show a sign on negative zero", () => {
    expect(formatAmount("-0.00")).toBe("0.00");
  });

  it("adds a plus sign to positive amounts when signed", () => {
    expect(formatAmount("2500.00", { signed: true })).toBe("+2,500.00");
    expect(formatAmount("-103.00", { signed: true })).toBe("-103.00");
    expect(formatAmount("0.00", { signed: true })).toBe("0.00");
  });

  it("keeps digits a float would lose", () => {
    expect(formatAmount("90071992547409.93")).toBe("90,071,992,547,409.93");
  });

  it.each(["", "10", "10.0", "10.000", "1,000.00", "abc", "1e3", " 10.00", "+10.00", "10.00 "])(
    "rejects %j",
    (input) => {
      expect(() => formatAmount(input)).toThrow(TypeError);
    },
  );
});

describe("formatMoney", () => {
  it("puts the currency code before the amount", () => {
    expect(formatMoney("1030.00", "USD")).toBe("USD 1,030.00");
    expect(formatMoney("2.00", "USD")).toBe("USD 2.00");
  });

  it("passes the signed option through", () => {
    expect(formatMoney("2500.00", "USD", { signed: true })).toBe("USD +2,500.00");
  });

  it("rejects invalid input", () => {
    expect(() => formatMoney("12.5", "USD")).toThrow(TypeError);
  });
});

describe("isNegativeAmount", () => {
  it("detects negative amounts without parsing to a number", () => {
    expect(isNegativeAmount("-103.00")).toBe(true);
    expect(isNegativeAmount("103.00")).toBe(false);
    expect(isNegativeAmount("-0.00")).toBe(false);
  });
});
