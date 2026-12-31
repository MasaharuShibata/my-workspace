export const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

export const invalidKey = () => json({ message: "鍵が無効です" }, 401);
export const badRequest = (message: string) => json({ message }, 400);
export const serverError = () => json({ message: "サーバーに接続できませんでした。少し待ってから、もう一度お試しください" }, 500);
