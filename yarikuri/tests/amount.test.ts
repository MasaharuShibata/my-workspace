import { expect, test } from "vitest";
import { parseAmount } from "@/lib/amount";

test.each([
  ["1,200", 1200], ["1200", 1200], ["１２００", 1200], ["１，２００", 1200],
  ["1200円", 1200], ["¥1,200", 1200], [" 850 ", 850], ["2147483647", 2147483647],
])("%s を受け付ける", (raw, value) => {
  expect(parseAmount(raw)).toEqual({ ok: true, value });
});
test.each(["0", "-5", "1.5", "abc", "", "2147483648", "12e3"])("%s は断る", (raw) => {
  const r = parseAmount(raw);
  expect(r.ok).toBe(false);
  if (!r.ok) expect(r.message).not.toBe("");
});
