import { readWholeNumber } from "./whole-number";

it.each([
  ["0", 0],
  ["1500000", 1_500_000],
  [" 1.500.000 ", 1_500_000],
  ["1,500,000", 1_500_000],
  ["1 500 000", 1_500_000],
  ["1000000000000", 1_000_000_000_000],
])("reads %j", (numberText, expectedNumber) => {
  expect(readWholeNumber(numberText, 1_000_000_000_000)).toBe(expectedNumber);
});

it.each(["", "-1", "1.5", "1,50", "1.5000", "abc", "1e3", "1000000000001"])("refuses %j", (numberText) => {
  expect(readWholeNumber(numberText, 1_000_000_000_000)).toBeUndefined();
});
