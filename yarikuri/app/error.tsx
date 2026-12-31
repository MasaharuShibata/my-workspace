"use client";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main>
      <h1 className="page-title">データを読み込めませんでした</h1>
      <div className="page-body form">
        <p>通信状況を確認して、もう一度お試しください。</p>
        <button className="button" onClick={reset}>もう一度読み込む</button>
      </div>
    </main>
  );
}
