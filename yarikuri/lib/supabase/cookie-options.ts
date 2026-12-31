// ブラウザのJavaScriptからはSupabaseに接続しないので、cookieを読ませない
export const cookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: 60 * 60 * 24 * 400,
};
