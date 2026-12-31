import Link from "next/link";
import { EntryList } from "@/components/EntryList";
import { loadCategories } from "@/lib/categories";
import { addMonths, isValidDate, monthEnd, monthStart, todayJst } from "@/lib/date";
import { loadEntries } from "@/lib/entries";
import { yen } from "@/lib/form";
import { createClient } from "@/lib/supabase/server";

export default async function EntriesPage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const { month } = await searchParams;
  const first = isValidDate(`${month}-01`) ? `${month}-01` : monthStart(todayJst());
  const supabase = await createClient();
  const categories = await loadCategories(supabase);
  const [entries, recurring] = await Promise.all([
    loadEntries(supabase, categories, { from: first, to: monthEnd(first) }),
    supabase.from("recurring_items").select("type, amount, to_month").lte("from_month", first),
  ]);
  if (recurring.error) throw recurring.error;

  const sum = (rows: { amount: number }[]) => rows.reduce((s, r) => s + r.amount, 0);
  const active = recurring.data.filter((r) => !r.to_month || r.to_month >= first);
  const expenses = entries.filter((e) => e.type === "expense");
  const income = sum(active.filter((r) => r.type === "income")) + sum(entries.filter((e) => e.type === "income"));
  const fixed = sum(active.filter((r) => r.type === "fixed"));
  const byCategory = [...new Set(expenses.map((e) => e.category))]
    .map((name) => ({ name, total: sum(expenses.filter((e) => e.category === name)) }))
    .sort((a, b) => b.total - a.total);
  const [y, m] = first.split("-").map(Number);

  return (
    <main>
      <h1 className="page-title">{y}年{m}月の記録</h1>
      <nav className="month-nav" aria-label="月の切り替え">
        <Link href={`/entries?month=${addMonths(first, -1).slice(0, 7)}`}>前の月</Link>
        <Link href={`/entries?month=${addMonths(first, 1).slice(0, 7)}`}>次の月</Link>
      </nav>
      <dl className="totals">
        <div><dt>収入</dt><dd>{yen(income)}</dd></div>
        <div><dt>固定費</dt><dd>{yen(fixed)}</dd></div>
        <div><dt>支出</dt><dd>{yen(sum(expenses))}</dd></div>
      </dl>
      {byCategory.length > 0 && (
        <section className="section">
          <h2>カテゴリ別の支出</h2>
          <ul className="list">
            {byCategory.map((c) => (
              <li key={c.name} className="row"><span className="row-main">{c.name}</span><span className="row-amount">{yen(c.total)}</span></li>
            ))}
          </ul>
        </section>
      )}
      <section className="section">
        <h2>記録</h2>
        {entries.length ? <EntryList entries={entries} /> : <p>この月の記録はまだありません。<Link href="/add">記録を追加する</Link></p>}
      </section>
    </main>
  );
}
