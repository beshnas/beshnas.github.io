import { Link } from "wouter";
import { ArrowLeft, ArrowUpLeft, Compass, MapPin, Search, ShieldCheck, Sparkles, ThumbsDown, ThumbsUp, Users } from "lucide-react";
import { useState } from "react";
import { trpc } from "@/lib/trpc";

const categories = ["همه", "خوراک و نوشیدنی", "خدمات", "فروشگاهی", "سلامت و زیبایی", "آموزش", "فناوری", "خانه و ساختمان", "سایر"];

type BusinessCardProps = { business: any; rank?: number; negative?: boolean };

function BusinessCard({ business, rank, negative = false }: BusinessCardProps) {
  return (
    <Link href={`/business/${business.slug}`} className="group block">
      <article className="h-full overflow-hidden rounded-[1.35rem] border border-[#14213d]/10 bg-white transition duration-200 hover:-translate-y-1 hover:border-[#14213d]/25 hover:shadow-[0_18px_40px_rgba(20,33,61,.10)]">
        <div className="relative aspect-[1.55] overflow-hidden bg-[#dce8df]">
          <img src={business.imageUrl} alt={business.name} className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
          {rank ? <div className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-xl bg-[#d2f34b] text-sm font-black text-[#14213d]">۰{rank}</div> : null}
          <div className="absolute bottom-3 right-3 rounded-full bg-[#f8f6f0]/90 px-3 py-1 text-[11px] font-bold text-[#14213d] backdrop-blur-sm">{business.category}</div>
        </div>
        <div className="p-4">
          <div className="flex items-start justify-between gap-3">
            <h3 className="font-black tracking-tight text-[#14213d]">{business.name}</h3>
            <ArrowUpLeft size={17} className="shrink-0 text-[#9aa5af] transition group-hover:-translate-x-1 group-hover:-translate-y-1 group-hover:text-[#14213d]" />
          </div>
          <p className="mt-2 flex items-center gap-1 text-xs leading-6 text-[#6d7781]"><MapPin size={13} className="shrink-0" />{business.address}</p>
          <div className="mt-4 flex items-center gap-3 border-t border-[#14213d]/[0.08] pt-3 text-xs font-bold">
            <span className="flex items-center gap-1 text-[#4d8d60]"><ThumbsUp size={14} />{business.positiveVotes}</span>
            <span className="flex items-center gap-1 text-[#e26d51]"><ThumbsDown size={14} />{business.negativeVotes}</span>
            <span className={`mr-auto rounded-full px-2 py-1 text-[10px] ${negative ? "bg-[#fff0ec] text-[#bf573f]" : "bg-[#f0f7de] text-[#5e7433]"}`}>{negative ? "نیازمند توجه" : "برتر این هفته"}</span>
          </div>
        </div>
      </article>
    </Link>
  );
}

function EmptyState({ title, detail }: { title: string; detail: string }) {
  return <div className="rounded-[1.35rem] border border-dashed border-[#14213d]/15 bg-white/60 p-8 text-center"><Sparkles className="mx-auto mb-3 text-[#a0b17a]" size={25} /><p className="font-black text-[#14213d]">{title}</p><p className="mt-1 text-sm text-[#6d7781]">{detail}</p></div>;
}

export default function Home() {
  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState("همه");
  const featured = trpc.home.featured.useQuery();
  const businesses = trpc.business.list.useQuery({ search: search || undefined, category: activeCategory });

  return (
    <div className="min-h-screen bg-[#f8f6f0] text-[#14213d]">
      <header className="sticky top-0 z-30 border-b border-[#14213d]/10 bg-[#f8f6f0]/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-2.5"><span className="grid h-10 w-10 place-items-center rounded-[13px] bg-[#14213d] text-[#d2f34b] shadow-[4px_4px_0_#d2f34b]"><MapPin size={21} fill="currentColor" /></span><span className="text-xl font-black tracking-tight">بشناس</span></Link>
          <nav className="flex items-center gap-2"><Link href="/admin" className="hidden rounded-full px-3 py-2 text-sm font-bold text-[#53606f] transition hover:bg-white sm:block">صف بررسی</Link><Link href="/submit" className="rounded-full bg-[#14213d] px-4 py-2.5 text-sm font-black text-[#d2f34b] transition hover:bg-[#23365d]">ثبت کسب‌وکار <span className="mr-1">+</span></Link></nav>
        </div>
      </header>

      <main>
        <section className="relative overflow-hidden border-b border-[#14213d]/10">
          <div className="pointer-events-none absolute -left-20 -top-28 h-80 w-80 rounded-full bg-[#d2f34b]/50 blur-3xl" />
          <div className="mx-auto grid max-w-7xl gap-10 px-4 pb-14 pt-12 sm:px-6 lg:grid-cols-[1.25fr_.75fr] lg:px-8 lg:pb-20 lg:pt-20">
            <div className="relative">
              <div className="mb-6 flex items-center gap-2 text-xs font-black uppercase tracking-[.18em] text-[#6d7781]"><span className="h-2 w-2 rounded-full bg-[#ff805d]" /> راهنمای زنده محله</div>
              <h1 className="max-w-3xl text-4xl font-black leading-[1.18] tracking-[-.04em] sm:text-6xl">قبل از انتخاب،<br /><span className="relative inline-block"><span className="relative z-10">بشناس.</span><span className="absolute bottom-1 right-0 -z-0 h-4 w-full -rotate-2 rounded-full bg-[#d2f34b]" /></span></h1>
              <p className="mt-6 max-w-xl text-base leading-8 text-[#5d6874] sm:text-lg">کسب‌وکارهای واقعی اطراف تو، با اطلاعاتی که خود مردم معرفی و بررسی می‌کنند. بدون ثبت‌نام، بدون پیچیدگی.</p>
              <div className="mt-8 flex flex-wrap gap-3"><Link href="/submit" className="inline-flex items-center gap-2 rounded-2xl bg-[#d2f34b] px-5 py-3.5 font-black text-[#14213d] shadow-[5px_5px_0_#14213d] transition hover:translate-x-0.5 hover:translate-y-0.5 hover:shadow-[3px_3px_0_#14213d]">کسب‌وکارت را به نقشه اضافه کن <ArrowLeft size={18} /></Link><a href="#discover" className="inline-flex items-center gap-2 rounded-2xl border border-[#14213d]/15 bg-white/60 px-5 py-3.5 font-bold text-[#14213d] transition hover:bg-white"><Compass size={18} /> کشف کسب‌وکارها</a></div>
              <div className="mt-9 flex flex-wrap gap-x-6 gap-y-2 text-xs font-bold text-[#76808a]"><span className="flex items-center gap-1.5"><Users size={15} />کاربرمحور</span><span className="flex items-center gap-1.5"><ShieldCheck size={15} />بررسی‌شده</span><span className="flex items-center gap-1.5"><MapPin size={15} />مکان‌محور</span></div>
            </div>
            <div className="relative flex min-h-[280px] items-center justify-center lg:min-h-[360px]">
              <div className="absolute inset-4 rounded-[2rem] border-2 border-dashed border-[#14213d]/15" />
              <div className="absolute left-5 top-4 rounded-2xl bg-white p-3 shadow-[0_16px_40px_rgba(20,33,61,.14)]"><span className="mb-2 block h-2 w-16 rounded-full bg-[#d2f34b]" /><span className="block text-xs font-black">نقطه‌ای که می‌شناسی</span><span className="mt-1 block text-[10px] text-[#7b858f]">به نقشه اضافه‌اش کن</span></div>
              <div className="relative grid h-48 w-48 place-items-center rounded-full border-[18px] border-[#d2f34b] bg-[#14213d] shadow-[14px_14px_0_#ff805d] sm:h-60 sm:w-60"><MapPin className="text-[#d2f34b]" size={76} strokeWidth={1.4} /><span className="absolute bottom-8 rounded-full bg-[#f8f6f0] px-3 py-1 text-[10px] font-black text-[#14213d]">اینجا، نزدیک تو</span></div>
              <div className="absolute bottom-4 right-2 rounded-2xl bg-[#ff805d] px-4 py-3 text-xs font-black text-[#14213d] shadow-[5px_5px_0_#14213d]">هر رأی، یک نشانه</div>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-black uppercase tracking-[.18em] text-[#e26d51]">دوره جاری · پنج‌شنبه تا پنج‌شنبه</p><h2 className="mt-2 text-2xl font-black tracking-tight">برترین‌های این هفته</h2></div><span className="rounded-full bg-[#14213d] px-3 py-1.5 text-xs font-bold text-[#d2f34b]">امتیازها هر پنج‌شنبه ۱۲ ظهر تازه می‌شوند</span></div>
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">{featured.isLoading ? [1, 2, 3].map(item => <div key={item} className="h-72 animate-pulse rounded-[1.35rem] bg-[#e9e8df]" />) : featured.data?.positive.length ? featured.data.positive.slice(0, 3).map((business, index) => <BusinessCard key={business.id} business={business} rank={index + 1} />) : <EmptyState title="هنوز برنده‌ای نداریم" detail="اولین کسب‌وکار را معرفی کن تا این بخش جان بگیرد." />}</div>
        </section>

        <section className="border-y border-[#14213d]/10 bg-[#eef4e9]">
          <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8"><div className="mb-5 flex items-end justify-between gap-3"><div><p className="text-xs font-black uppercase tracking-[.18em] text-[#bf573f]">شفافیت محلی</p><h2 className="mt-2 text-2xl font-black tracking-tight">این‌ها بیشتر از همه رأی منفی گرفته‌اند</h2></div><ThumbsDown className="hidden text-[#e26d51] sm:block" /></div><div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">{featured.isLoading ? [1, 2, 3].map(item => <div key={item} className="h-72 animate-pulse rounded-[1.35rem] bg-[#dfe9dc]" />) : featured.data?.negative.length ? featured.data.negative.slice(0, 3).map((business, index) => <BusinessCard key={business.id} business={business} rank={index + 1} negative />) : <EmptyState title="هنوز رأی منفی ثبت نشده" detail="بازخورد منصفانه، به انتخاب بهتر همه کمک می‌کند." />}</div></div>
        </section>

        <section id="discover" className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-end md:justify-between"><div><p className="text-xs font-black uppercase tracking-[.18em] text-[#6d7781]">فهرست محله</p><h2 className="mt-2 text-3xl font-black tracking-tight">همه کسب‌وکارها</h2></div><div className="relative w-full md:max-w-sm"><Search className="absolute right-4 top-1/2 -translate-y-1/2 text-[#8a949d]" size={18} /><input value={search} onChange={event => setSearch(event.target.value)} placeholder="نام، حوزه یا آدرس را جست‌وجو کن" className="w-full rounded-2xl border border-[#14213d]/15 bg-white py-3.5 pl-4 pr-11 text-sm outline-none transition placeholder:text-[#9aa3ab] focus:border-[#14213d] focus:ring-4 focus:ring-[#d2f34b]/40" /></div></div>
          <div className="mb-7 flex gap-2 overflow-x-auto pb-1">{categories.map(category => <button key={category} type="button" onClick={() => setActiveCategory(category)} className={`whitespace-nowrap rounded-full px-4 py-2 text-xs font-black transition ${activeCategory === category ? "bg-[#14213d] text-[#d2f34b]" : "bg-white text-[#64707b] hover:bg-[#e9efe1]"}`}>{category}</button>)}</div>
          {businesses.isLoading ? <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{[1, 2, 3, 4, 5, 6].map(item => <div key={item} className="h-80 animate-pulse rounded-[1.35rem] bg-[#e9e8df]" />)}</div> : businesses.data?.length ? <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{businesses.data.map(business => <BusinessCard key={business.id} business={business} />)}</div> : <EmptyState title="موردی با این مشخصات پیدا نشد" detail="حوزه دیگری را امتحان کن یا اولین کسب‌وکار این دسته باش." />}
        </section>
      </main>
      <footer className="border-t border-[#14213d]/10 px-4 py-8 text-center text-xs text-[#76808a]"><span className="font-black text-[#14213d]">بشناس</span>؛ برای انتخاب‌های محلی بهتر، با کمک آدم‌های محلی.</footer>
    </div>
  );
}
