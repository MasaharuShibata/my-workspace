export type FormState = { ok?: string; error?: string; token?: string };

export const SAVE_ERROR = "保存できませんでした。通信状況を確認して、もう一度お試しください";

export const yen = (n: number) => `${n.toLocaleString("ja-JP")}円`;

export const text = (fd: FormData, key: string) => String(fd.get(key) ?? "").trim();
