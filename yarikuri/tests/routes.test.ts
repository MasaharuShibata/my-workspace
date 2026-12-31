import { expect, test } from "vitest";
import { isPublicPath, safeNext } from "@/lib/routes";

test.each(["/login", "/api/widget", "/api/shortcut/entries", "/api/shortcut/categories", "/manifest.webmanifest", "/icons/a.png"])(
  "%s は公開", (p) => expect(isPublicPath(p)).toBe(true));
test.each(["/", "/add", "/settings", "/api/other", "/loginx", "/api/widgets"])(
  "%s は非公開", (p) => expect(isPublicPath(p)).toBe(false));
test("ログイン後の戻り先は自サイト内だけ", () => {
  expect(safeNext("/add?x=1")).toBe("/add?x=1");
  for (const bad of ["//evil.com", "/\\evil.com", "/\t/evil.com", "https://evil.com", "", null, "/login"]) expect(safeNext(bad)).toBe("/");
});
