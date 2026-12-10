export type Snapshot = { listing_id: string | number; title: string; views: number | string | null; num_favorers: number | string | null; captured_at: string };
export type DailyMetric = { date: string; revenue: number; orders: number; visits: number; adSpend: number | null; adRevenue: number | null };
export const dateOffset = (day: string, n: number) => new Date(Date.parse(day + "T00:00:00Z") + n * 86400000).toISOString().slice(0, 10);
const numeric = (v: unknown) => v == null || v === "" || !Number.isFinite(Number(v)) ? null : Number(v);
export function change(current: number | null, previous: number | null) {
  return current == null || previous == null || previous <= 0 ? null : (current - previous) / previous * 100;
}
export function summarizeSnapshots(rows: Snapshot[], days: number, end: string, truncated = false) {
  const groups = new Map<string, Map<string, Snapshot>>();
  for (const row of rows) {
    const id = String(row.listing_id), date = row.captured_at.slice(0,10);
    if (!groups.has(id)) groups.set(id, new Map());
    groups.get(id)!.set(date, row);
  }
  const boundary = dateOffset(end, -days), start = dateOffset(end, -2 * days);
  const items = [...groups].flatMap(([id, dates]) => {
    const a = dates.get(start), b = dates.get(boundary), c = dates.get(end);
    if (!a || !b || !c) return [];
    const x = numeric(a.views), y = numeric(b.views), z = numeric(c.views);
    if (x == null || y == null || z == null || x < 0 || y < x || z < y) return [];
    return [{ id, title: c.title, previous: y-x, current: z-y, delta: change(z-y, y-x) }];
  });
  const current = items.reduce((sum, item) => sum + item.current, 0), previous = items.reduce((sum,item) => sum + item.previous, 0);
  return { items: truncated ? [] : items, current: !truncated && items.length ? current : null, previous: !truncated && items.length ? previous : null, delta: !truncated && items.length ? change(current, previous) : null, start, boundary, end, truncated, tracked: groups.size };
}
export function summarizeDaily(rows: DailyMetric[], days: number, end: string) {
  const byDate = new Map(rows.map(row => [row.date,row]));
  function range(offset: number) {
    const entries = Array.from({length:days},(_,i)=>byDate.get(dateOffset(end,-offset-i)));
    if (entries.some(r=>!r)) return null;
    const valid = entries as DailyMetric[];
    const sum = (key: "revenue"|"orders"|"visits"|"adSpend"|"adRevenue") => valid.some(r=>r[key]==null) ? null : valid.reduce((a,r)=>a+(r[key]??0),0);
    const revenue=sum("revenue"), orders=sum("orders"), visits=sum("visits"), spend=sum("adSpend"), ads=sum("adRevenue");
    return {revenue,orders,visits,conversion: visits && orders != null ? orders/visits*100 : null,roas: spend && ads != null ? ads/spend : null,adSpend:spend,adRevenue:ads};
  }
  return { current:range(0), previous:range(days) };
}
