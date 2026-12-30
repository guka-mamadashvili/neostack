import Link from 'next/link';
import {count,desc,sql} from 'drizzle-orm';
import {ArrowUpRight,FileText,FolderOpen,Inbox,Layers} from 'lucide-react';
import {adminLanguage} from '@/admin/locale';
import {tbilisi} from '@/admin/format';
import {contentRoles,inquiryRoles,requireAdministrator} from '@/auth/access';
import {db} from '@/db';
import {activity,content,inquiry,translation} from '@/db/schema';

export default async function Dashboard() {
  const actor=await requireAdministrator();
  const {locale,labels}=await adminLanguage();
  const phrase=(en:string,ka:string)=>locale==='ka'?ka:en;
  const canSeeInquiries=inquiryRoles.includes(actor.role);
  const canSeeContent=contentRoles.includes(actor.role);
  const [totals,records,recent,changes,completeness,trend]=await Promise.all([
    canSeeInquiries?db().select({status:inquiry.status,total:count()}).from(inquiry).groupBy(inquiry.status):[],
    canSeeContent?db().select({kind:content.kind,published:content.published,total:count()}).from(content).groupBy(content.kind,content.published):[],
    canSeeInquiries?db().select({id:inquiry.id,name:inquiry.name,company:inquiry.company,createdAt:inquiry.createdAt}).from(inquiry).orderBy(desc(inquiry.createdAt)).limit(6):[],
    actor.role==='SUPER_ADMIN'?db().select().from(activity).orderBy(desc(activity.createdAt)).limit(6):[],
    canSeeContent?db().select({lng:translation.locale,total:count()}).from(translation).where(sql`${translation.title} <> '' and ${translation.summary} <> ''`).groupBy(translation.locale):[],
    canSeeInquiries?db().execute<{day:string;total:number}>(sql`select to_char(day,'Dy') as day,(select count(*)::int from inquiries where (created_at at time zone 'Asia/Tbilisi')::date=day::date) as total from generate_series((now() at time zone 'Asia/Tbilisi')::date-6,(now() at time zone 'Asia/Tbilisi')::date,interval '1 day') as day`):null,
  ]);
  const stats=[
    ...(canSeeInquiries?[[phrase('Total inquiries','ყველა შეტყობინება'),totals.reduce((sum,item)=>sum+item.total,0),Inbox],[phrase('New inquiries','ახალი შეტყობინებები'),totals.find(item=>item.status==='new')?.total??0,Inbox],[phrase('In progress','მიმდინარე'),totals.find(item=>item.status==='in_progress')?.total??0,Inbox]] as const:[]),
    ...(canSeeContent?[[phrase('Published projects','გამოქვეყნებული პროექტები'),records.find(item=>item.kind==='projects'&&item.published)?.total??0,FolderOpen],[phrase('Published services','გამოქვეყნებული სერვისები'),records.find(item=>item.kind==='services'&&item.published)?.total??0,Layers],[phrase('Drafts','მონახაზები'),records.filter(item=>!item.published).reduce((sum,item)=>sum+item.total,0),FileText]] as const:[]),
  ];
  const maximum=Math.max(1,...(trend?.rows.map(row=>row.total)??[]));
  return <>
    <div className="admin-page-top"><div><span>{labels.workspace}</span><h1>{labels.dashboard}</h1><p>{actor.name}</p></div><Link className="button button-outline" href="/admin/password">{labels.account}<ArrowUpRight size={16}/></Link></div>
    <div className="admin-stats">{stats.map(([title,value,Icon])=><article className="admin-pane stat" key={title}><span>{title}<Icon size={17}/></span><strong>{value}</strong></article>)}</div>
    <div className="admin-dashboard-panels">
      {canSeeInquiries&&<><section className="admin-pane"><h2>{phrase('Recent inquiries','ბოლო შეტყობინებები')}</h2>{recent.length?recent.map(item=><Link className="admin-line" key={item.id} href={'/admin/messages/'+item.id}><span>{item.name}{item.company?' · '+item.company:''}</span><time>{tbilisi(item.createdAt,locale)}</time></Link>):<p>{labels.empty}</p>}</section>
        <section className="admin-pane"><h2>{phrase('Inquiries over seven days','შეტყობინებები შვიდ დღეში')}</h2><div className="trend">{trend?.rows.map(row=><div key={row.day}><span>{row.total}</span><i style={{height:`${Math.max(4,row.total/maximum*85)}px`}}/><span>{row.day}</span></div>)}</div></section></>}
      {canSeeContent&&<section className="admin-pane"><h2>{phrase('Translation completeness','თარგმანების სისრულე')}</h2>{['ka','en','ru'].map(lng=><div className="admin-line" key={lng}><span>{lng.toUpperCase()}</span><span>{completeness.find(item=>item.lng===lng)?.total??0} / {records.reduce((sum,item)=>sum+item.total,0)}</span></div>)}</section>}
      {actor.role==='SUPER_ADMIN'&&<section className="admin-pane"><h2>{phrase('Recent changes','ბოლო ცვლილებები')}</h2>{changes.length?changes.map(item=><div className="admin-line" key={item.id}><span>{item.action} · {item.resource}</span><time>{tbilisi(item.createdAt,locale)}</time></div>):<p>{labels.empty}</p>}</section>}
    </div>
  </>;
}
