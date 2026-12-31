import Link from "next/link";

export default function NotFound() {
  return (
    <main>
      <h1 className="page-title">見つかりませんでした</h1>
      <p className="page-body">削除された記録か、URLが違う可能性があります。<Link href="/entries">記録の一覧へ</Link></p>
    </main>
  );
}
