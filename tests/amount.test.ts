import { expect, test } from "vitest";
import { compactAmount, exactAmount } from "../apps/client/amount.js";

test.each([
  ["999", "999"],
  ["1000", "1k"],
  ["999999", "999k"],
  ["2050025", "2M"],
  ["-2050025", "-2M"],
  ["1000000000", "1Md"],
  ["9007199254740993", "9e15"],
])("affiche %s sous la forme %s", (source, expected) => {
  expect(compactAmount(source)).toBe(expected);
});

test("la valeur exacte reste lisible au-delà de la précision des nombres JavaScript", () => {
  expect(exactAmount("9007199254740993").replace(/\s/g, " ")).toBe("9 007 199 254 740 993");
});
