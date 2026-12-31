const PUBLIC_EXACT = new Set(["/login", "/api/widget", "/manifest.webmanifest"]);
const PUBLIC_PREFIX = ["/api/shortcut/", "/icons/"];

/** ログインしていなくても開けるパス。APIは各ルートで鍵を確認する。 */
export function isPublicPath(path: string): boolean {
  return PUBLIC_EXACT.has(path) || PUBLIC_PREFIX.some((p) => path.startsWith(p));
}

/** ログイン後の戻り先。他サイトへ飛ばされないよう、サイト内のパスだけを通す。 */
export function safeNext(next: string | null | undefined): string {
  if (!next || !/^\/(?![/\\])[^\\\x00-\x1f]*$/.test(next) || next.startsWith("/login")) return "/";
  return next;
}
