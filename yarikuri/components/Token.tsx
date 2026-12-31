"use client";

import { useState } from "react";

export function Token({ token }: { token: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="notice form" role="status">
      <p>この鍵は今しか表示されません。コピーして、設定する場所に貼り付けてください。</p>
      <p className="token">{token}</p>
      <button type="button" className="button" onClick={() => navigator.clipboard.writeText(token).then(() => setCopied(true), () => setCopied(false))}>
        {copied ? "コピーしました" : "鍵をコピー"}
      </button>
    </div>
  );
}
