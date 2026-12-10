"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Activity, ArrowUpRight, BarChart3, Calendar, Image as ImageIcon, RefreshCw, Search, Sparkles, Tag, Workflow } from "lucide-react";
import { getEtsyStats, getLucyCredits } from "@/lib/api/etsy";
import { api } from "@/lib/api/client";
import type { EtsyStats, LucyCreditStatus } from "@/lib/api/types";
import { useSession } from "@/lib/session";
import { useSubscription } from "@/lib/subscription";
import { LanguageSwitcher, useI18n } from "@/lib/i18n";
import { change, dateOffset, summarizeDaily, summarizeSnapshots, type DailyMetric, type Snapshot } from "@/lib/store-intelligence";

type History = { history: Snapshot[]; days: number; truncated: boolean };
const panel = "rounded-2xl border border-[#333333]/10 bg-white p-5";
const button = "inline-flex items-center gap-2 rounded-xl border border-[#333333]/10 bg-white px-3 py-2 text-sm font-semibold hover:border-[#F74E03] disabled:opacity-40";
export default function HomeDashboard() {
  const {locale} = useI18n();
  const uk = locale === "uk";
  const l = (en: string, ua: string) => uk ? ua : en;
  const { user, primaryShop, etsyConnection, status } = useSession();
  const { paid } = useSubscription();
  const shopId = primaryShop?.id;
  const connected = status === "authenticated" && Boolean(shopId && etsyConnection?.connected && etsyConnection.connectionHealth !== "expired");
  const [period,setPeriod] = useState(7);
  const [revision,setRevision] = useState(0);
  const [result,setResult] = useState<{shopId:string; stats:EtsyStats|null; history:History|null; loaded:string}|null>(null);
  const [credits,setCredits] = useState<LucyCreditStatus|null>(null);
  const [imported,setImported] = useState<{shopId:string; rows:DailyMetric[]; currency:string}|null>(null);
  const [currency,setCurrency] = useState("USD");
  const [importError,setImportError] = useState("");
  const [loading,setLoading] = useState(false);
  const [error,setError] = useState(false);
  const visible = connected && paid && result?.shopId === shopId ? result : null;
  const metrics = connected && paid && imported?.shopId === shopId ? imported : null;
  const now = new Date();
  const today = new Date(now.getTime()-now.getTimezoneOffset()*60000).toISOString().slice(0,10);
  const end = dateOffset(today,-1);
  useEffect(()=>{
    let live=true;
    if(status==="authenticated") void getLucyCredits().then(x=>{if(live)setCredits(x)}).catch(()=>{if(live)setCredits(null)});
    if (!connected || !paid || !shopId) return ()=>{live=false};
    setLoading(true);setError(false);
    void Promise.allSettled([getEtsyStats(),api.get<History>("/frontend-api/etsy/monitoring?days=30")]).then(([a,b])=>{
      if(!live)return;
      setResult({shopId,stats:a.status==="fulfilled"?a.value:null,history:b.status==="fulfilled"?b.value:null,loaded:new Date().toISOString()});
      setError(a.status==="rejected"||b.status==="rejected");setLoading(false);
    });
    return ()=>{live=false};
  },[connected,paid,shopId,status,revision]);
  const history=useMemo(()=>summarizeSnapshots(visible?.history?.history??[],period,end,visible?.history?.truncated),[visible,period,end]);
  const sales=useMemo(()=>summarizeDaily(metrics?.rows??[],period,end),[metrics,period,end]);
  const currencyFormat=(n:number|null|undefined)=>n==null?"—":new Intl.NumberFormat(locale,{style:"currency",currency:metrics?.currency??"USD"}).format(n);
  const numberFormat=(n:number|null|undefined)=>n==null?"—":new Intl.NumberFormat(locale,{maximumFractionDigits:2}).format(n);
  const declines=history.items.filter(x=>x.delta!==null&&x.delta<=-20).sort((a,b)=>(a.delta??0)-(b.delta??0));
  const growing=history.items.filter(x=>x.delta!==null&&x.delta>=20).sort((a,b)=>(b.delta??0)-(a.delta??0));
  async function importStats(file:File) {
    setImportError("");
    if(!shopId||!paid)return;
    try {
      if(file.size>5*1024*1024)throw Error();
      const XLSX=await import("xlsx");
      const book=XLSX.read(await file.arrayBuffer(),{type:"array"});
      const data=XLSX.utils.sheet_to_json<Record<string,unknown>>(book.Sheets[book.SheetNames[0]],{raw:false,defval:""});
      const dates=new Set<string>();
      const rows=data.map(r=>{
        const date=String(r.date??"").trim();
        if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date||date>end||dates.has(date))throw Error();
        dates.add(date);
        const num=(key:string,optional=false)=>{const v=r[key];if(v==null||String(v).trim()===""){if(optional)return null;throw Error()}const n=Number(v);if(!Number.isFinite(n)||n<0)throw Error();return n};
        const revenue=num("revenue")!,orders=num("orders")!,visits=num("visits")!;
        if(!Number.isInteger(orders)||!Number.isInteger(visits))throw Error();
        return {date,revenue,orders,visits,adSpend:num("adSpend",true),adRevenue:num("adRevenue",true)};
      });
      if(!rows.length||rows.length>400)throw Error();
      setImported({shopId,rows,currency});
    } catch {setImportError(l("Invalid file. Use the template with unique dates and valid numeric values.","Некоректний файл. Використайте шаблон з унікальними датами та числовими значеннями."));}
  }
  const tools=[
    [l("Listing Studio","Лістинги"),l("SEO, drafts and bulk listing","SEO, чернетки та масове завантаження"),"/listings",Tag],
    [l("Visual Studio","Візуальна студія"),l("Product photos and mockups","Фото товарів та мокапи"),"/image-studio",ImageIcon],
    [l("Market research","Дослідження ринку"),l("Keywords and competitors","Ключові слова та конкуренти"),"/research",Search],
    [l("Automation","Автоматизація"),l("Workflows and publication","Процеси та публікації"),"/automation",Workflow],
  ] as const;
  const comparisons=[
    [l("Revenue","Виручка"),currencyFormat(sales.current?.revenue),change(sales.current?.revenue??null,sales.previous?.revenue??null)],
    [l("Orders","Замовлення"),numberFormat(sales.current?.orders),change(sales.current?.orders??null,sales.previous?.orders??null)],
    [l("Visits","Візити"),numberFormat(sales.current?.visits),change(sales.current?.visits??null,sales.previous?.visits??null)],
    [l("Conversion","Конверсія"),sales.current?.conversion==null?"—":numberFormat(sales.current.conversion)+"%",change(sales.current?.conversion??null,sales.previous?.conversion??null)],
    [l("Ads spend","Витрати Ads"),currencyFormat(sales.current?.adSpend),change(sales.current?.adSpend??null,sales.previous?.adSpend??null)],
    ["Ads ROAS",numberFormat(sales.current?.roas),change(sales.current?.roas??null,sales.previous?.roas??null)],
  ] as const;
  return <div className="min-h-screen bg-[#F7F4F1] px-4 py-6 sm:px-7 lg:px-9"><div className="mx-auto max-w-[1440px] space-y-6">
    <header className="flex flex-wrap items-center justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[0.18em] text-[#F74E03]">Lucy / Seller Workspace</p><h1 className="mt-2 text-3xl font-bold tracking-tight text-[#333333]">{primaryShop?.name??l("Your Etsy workspace","Ваш Etsy-магазин")}</h1><p className="mt-1 text-sm text-[#333333]/60">{l("Your business at a glance","Усі показники вашого бізнесу в одному місці")}{user?.name?" · "+user.name:""}</p></div><div className="flex flex-wrap items-center gap-2"><LanguageSwitcher/><button className={button} disabled={!connected||!paid||loading} onClick={()=>setRevision(x=>x+1)}><RefreshCw size={15}/>{loading?l("Syncing…","Оновлення…"):l("Refresh","Оновити")}</button><Link className="rounded-xl bg-[#F74E03] px-4 py-2.5 text-sm font-bold text-white" href="/connections">{l("Connections","Інтеграції")}</Link></div></header>
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#272727] px-4 py-3 text-white"><div className="flex flex-wrap items-center gap-3 text-xs"><span className={connected?"text-emerald-300":"text-amber-300"}>● {connected?l("Etsy connected","Etsy підключено"):l("Connect your shop","Підключіть магазин")}</span><span className="text-white/65">{visible?.loaded?l("Loaded","Оновлено")+": "+new Date(visible.loaded).toLocaleString(locale):l("No sync yet","Дані ще не завантажені")}</span></div>{credits&&<span className="text-xs font-semibold">{numberFormat(credits.totalAvailable)} AI credits</span>}</div>
    {!connected&&<div className="rounded-xl border border-[#F74E03]/20 bg-white p-4 text-sm">{l("Connect your own Etsy account to unlock live shop data.","Підключіть власний Etsy-акаунт, щоб отримати актуальні дані.")} <Link href="/connections" className="font-bold text-[#F74E03]">{l("Connect →","Підключити →")}</Link></div>}
    {connected&&!paid&&<div className={panel}>{l("A paid plan is required for shop analytics.","Для аналітики магазину потрібна активна підписка.")} <Link href="/billing" className="font-bold text-[#F74E03]">{l("View plan","Тариф")}</Link></div>}
    {error&&<p role="alert" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{l("Some sources failed to load. Missing metrics are not zero.","Частину джерел не вдалося завантажити. Недоступні показники не є нулями.")}</p>}
    <section><div className="mb-3 flex flex-wrap items-center justify-between gap-2"><div><h2 className="text-lg font-bold">{l("Sales & advertising","Продажі та реклама")}</h2><p className="text-xs text-[#333333]/60">{l("Seller-imported daily data · completed days","Імпортовані денні дані · повні дні")}</p></div><div className="flex rounded-xl border border-[#333333]/10 bg-white p-1">{[7,30,90].map(d=><button key={d} aria-pressed={period===d} onClick={()=>setPeriod(d)} className={"rounded-lg px-3 py-2 text-xs font-bold "+(period===d?"bg-[#272727] text-white":"text-[#333333]/60")}>{d} {l("days","днів")}</button>)}</div></div><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{comparisons.map(([title,value,delta])=><article key={title} className={panel}><p className="text-xs font-semibold text-[#333333]/60">{title}</p><p className="mt-2 text-3xl font-bold tabular-nums">{value}</p><p className={"mt-2 text-xs font-semibold "+(delta==null?"text-[#333333]/45":delta>=0?"text-emerald-700":"text-red-700")}>{delta==null?l("No comparison","Немає порівняння"):(delta>0?"+":"")+numberFormat(delta)+"% "+l("vs previous period","до попереднього періоду")}</p></article>)}</div></section>
    <section className={panel}><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-bold">{l("Import stats","Імпорт статистики Etsy / Ads")}</h2><p className="mt-1 text-xs text-[#333333]/60">{l("CSV/XLSX · local session only · one shop and currency","CSV/XLSX · тільки поточний сеанс · один магазин та валюта")}</p></div><div className="flex flex-wrap gap-2"><a className={button} download="lucy-daily-stats.csv" href="data:text/csv;charset=utf-8,date%2Crevenue%2Corders%2Cvisits%2CadSpend%2CadRevenue%0A">{l("Template","Шаблон")}</a><select aria-label={l("Currency","Валюта")} className={button} value={currency} onChange={e=>setCurrency(e.target.value)}>{["USD","EUR","GBP","PLN","UAH"].map(c=><option key={c}>{c}</option>)}</select><label className={button+" cursor-pointer"}>{l("Upload file","Завантажити файл")}<input type="file" accept=".csv,.xlsx" disabled={!connected||!paid} className="sr-only" onChange={e=>{const f=e.target.files?.[0];if(f)void importStats(f);e.target.value=""}}/></label></div></div>{importError&&<p role="alert" className="mt-3 text-sm text-red-700">{importError}</p>}{metrics&&<p className="mt-3 text-xs text-emerald-700">{metrics.rows.length} {l("days imported","днів імпортовано")} · {metrics.currency} <button className="ml-3 underline" onClick={()=>setImported(null)}>{l("Clear","Очистити")}</button></p>}</section>
    <div className="grid gap-4 xl:grid-cols-[1.25fr_1fr]"><section className={panel}><div className="flex items-center justify-between"><h2 className="font-bold">{l("Listing activity","Активність лістингів")}</h2><Link href="/monitoring" className="text-xs font-semibold text-[#F74E03]">{l("Monitoring","Моніторинг")} <ArrowUpRight size={13} className="inline"/></Link></div><div className="mt-4 grid grid-cols-3 gap-3">{[[l("Active listings","Активні"),visible?.stats?.activeListings],[l("Total views","Усі перегляди"),visible?.stats?.views],[l("Favorites","Вподобання"),visible?.stats?.favorites]].map(([label,v])=><div key={String(label)} className="rounded-xl bg-[#F7F4F1] p-3"><p className="text-xs text-[#333333]/55">{label}</p><p className="mt-1 text-xl font-bold">{numberFormat(v as number|null)}</p></div>)}</div><div className="mt-5 border-t border-[#333333]/10 pt-4"><p className="text-xs font-semibold">{l("Views gained · comparable listing cohort","Приріст переглядів · однакова група лістингів")}</p>{history.current!=null&&history.previous!=null?<div className="mt-4 space-y-3">{[[l("Previous","Попередній"),history.previous],[l("Current","Поточний"),history.current]].map(([label,v])=><div key={String(label)}><div className="mb-1 flex justify-between text-xs"><span>{label}</span><b>{numberFormat(v as number)}</b></div><div className="h-3 rounded-full bg-[#F7F4F1]"><div className="h-full rounded-full bg-[#F74E03]" style={{width:Math.max(0,Number(v)/Math.max(1,history.current!,history.previous!)*100)+"%"}}/></div></div>)}<p className="text-xs text-[#333333]/55">{history.items.length} / {history.tracked} {l("tracked listings","відстежуваних лістингів")} · {history.start} – {history.end}</p></div>:<p className="mt-4 rounded-xl bg-[#F7F4F1] p-4 text-sm text-[#333333]/60">{l("Insufficient comparable snapshots. Current history endpoint supports up to 30 days.","Недостатньо порівнюваних знімків. Поточний сервер повертає історію до 30 днів.")}</p>}</div></section>
    <section className={panel}><div className="flex items-center gap-2"><Sparkles size={19} className="text-[#F74E03]"/><h2 className="font-bold">{l("Marketing intelligence","Маркетингові рішення")}</h2></div><p className="mt-2 text-xs text-[#333333]/55">{l("Rules based on available evidence, not causal claims.","Рекомендації за наявними даними, без вигаданих причин.")}</p><div className="mt-4 space-y-3">{declines.slice(0,3).map(x=><div key={x.id} className="rounded-xl border border-red-100 bg-red-50 p-3"><p className="text-xs font-bold text-red-800">{numberFormat(x.delta)}% {l("view growth","динаміка переглядів")}</p><p className="mt-1 line-clamp-2 text-sm font-semibold">{x.title}</p><p className="mt-1 text-xs">{l("Audit search visibility, thumbnail and recent listing changes.","Перевірте пошукову видимість, головне фото та останні зміни.")}</p></div>)}{growing.slice(0,2).map(x=><div key={x.id} className="rounded-xl border border-emerald-100 bg-emerald-50 p-3"><p className="text-xs font-bold text-emerald-800">+{numberFormat(x.delta)}% {l("view growth","динаміка переглядів")}</p><p className="mt-1 line-clamp-2 text-sm font-semibold">{x.title}</p><p className="mt-1 text-xs">{l("Investigate what is working before scaling.","Перевірте фактори росту перед масштабуванням.")}</p></div>)}{!declines.length&&!growing.length&&<p className="rounded-xl bg-[#F7F4F1] p-3 text-sm text-[#333333]/55">{(history.items.length?l("No detected ±20% changes in comparable data.","Немає виявлених змін ±20% у порівнюваних даних."):l("Not enough comparable history to assess changes.","Недостатньо історії для оцінки змін."))}</p>}</div><Link href="/chat" className="mt-4 inline-flex items-center gap-2 text-sm font-bold text-[#F74E03]">{l("Ask Lucy for a deeper analysis","Запитати Люсю про детальний аналіз")} <ArrowUpRight size={15}/></Link></section></div>
    <section><h2 className="mb-3 text-lg font-bold">{l("Manage your shop","Управління магазином")}</h2><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{tools.map(([title,desc,href,Icon])=><Link className={panel+" hover:border-[#F74E03]/50"} href={href} key={href}><Icon size={21} className="text-[#F74E03]"/><h3 className="mt-3 font-bold">{title}</h3><p className="mt-1 text-xs text-[#333333]/55">{desc}</p></Link>)}</div></section>
    <div className="flex flex-wrap gap-3 text-xs text-[#333333]/60"><Link className={button} href="/analytics"><BarChart3 size={15}/>{l("Analytics","Аналітика")}</Link><Link className={button} href="/reports"><Calendar size={15}/>{l("Reports","Звіти")}</Link><Link className={button} href="/monitoring"><Activity size={15}/>{l("Monitor","Моніторинг")}</Link></div>
  </div></div>;
}
