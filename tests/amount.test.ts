import { expect, test } from "vitest";
import { compactAmount, exactAmount, roundRate } from "../apps/client/amount.js";

test.each([
  ["999", "999"],
  ["1000", "1k"],
  ["1234", "1.23k"],
  ["999999", "1M"],
  ["1050000", "1.05M"],
  ["2050025", "2.05M"],
  ["-2050025", "-2.05M"],
  ["1000000000", "1Md"],
  ["9007199254740993", "9.01e15"],
])("affiche %s sous la forme %s", (source, expected) => {
  expect(compactAmount(source)).toBe(expected);
});

test("la valeur exacte reste lisible au-delà de la précision des nombres JavaScript", () => {
  expect(exactAmount("9007199254740993").replace(/\s/g, " ")).toBe("9 007 199 254 740 993");
});

test.each([["1/4", 0n], ["1/2", 1n], ["4/3", 1n], ["-3/2", -2n], ["9007199254740993", 9007199254740993n]])(
  "arrondit le taux exact %s sans flottants", (source, expected) => expect(roundRate(source)).toBe(expected));
