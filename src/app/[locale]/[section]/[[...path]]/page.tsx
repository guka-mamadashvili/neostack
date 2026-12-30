import Image from 'next/image';
import Link from 'next/link';
import {notFound} from 'next/navigation';
import {ArrowLeft, ArrowUpRight, Building2, Search} from 'lucide-react';
import {ContactForm} from '@/components/contact-form';
import {Gallery} from '@/components/gallery';
import {ContactBand,Eyebrow,SectionHero,ServiceList,TextLink,visualIcons} from '@/components/site';
import {isLocale} from '@/i18n/routing';
import {messages} from '@/i18n/messages';
import {entries,entryImages,relatedEntries,type Entry} from '@/content/queries';
import {localize,methodology,privacy} from '@/content/catalog';
import {metadata,siteOrigin} from '@/content/metadata';
import {renderRichText} from '@/content/rich-text';

const sections=['about','services','projects','industries','partners','contact','privacy'] as const;
type Section=typeof sections[number];
type Props={params:Promise<{locale:string;section:string;path?:string[]}>;searchParams:Promise<Record<string,string|string[]|undefined>>};
const supportsDetail=(section:string)=>section==='services'||section==='projects'||section==='industries';
const validSection=(section:string):section is Section=>sections.some(value=>value===section);
export const dynamic='force-dynamic';

export async function generateMetadata({params}:Props) {
  const {locale,section,path}=await params;
  if (!isLocale(locale)||!validSection(section)) return {};
  const {nav,page}=messages[locale];
  const [[entry],[override]]=await Promise.all([
    path && supportsDetail(section)?entries(section,locale,{slug:path[0]}):entries('pages',locale,{slug:section}),
    entries('seo',locale,{slug:path?`${section}-${path[0]}`:section}),
  ]);
  const copy = section==='privacy' ? privacy[locale][0] : page[`${section}Body`];
  return metadata(locale,`/${section}${path?'/'+path.join('/'):''}`,override?.title||entry?.seoTitle||entry?.title||nav[section],override?.summary||entry?.seoDescription||entry?.summary||copy);
}

const displayBody=(value:string)=> <div className="prose" dangerouslySetInnerHTML={{__html:renderRichText(value)}}/>;

export default async function PublicPage({params,searchParams}:Props) {
  const {locale,section,path}=await params;
  if (!isLocale(locale)||!validSection(section)||(path && (path.length!==1 || !supportsDetail(section)))) notFound();
  const {nav,page,home,contact}=messages[locale];
  const base=`/${locale}/${section}`;
  if (path && supportsDetail(section)) {
    const [entry]=await entries(section,locale,{slug:path[0]});
    if (!entry) notFound();
    const [photos,related,siblings]=await Promise.all([entryImages([entry.id],locale),relatedEntries(entry.id,locale),section==='projects'?entries(section,locale):[]]);
    const index=siblings.findIndex(item=>item.id===entry.id);
    const images=photos.get(entry.id) ?? [];
    const demo=section==='projects' && (entry.id===entry.slug || entry.visual==='demo');
    const Icon=visualIcons[entry.visual as keyof typeof visualIcons] ?? Building2;
    const schema=section==='services'?{'@context':'https://schema.org','@type':'Service',name:entry.title,description:entry.summary,provider:{'@type':'Organization',name:'NEOSTACK'},url:siteOrigin()+base+'/'+entry.slug}:null;
    const breadcrumbs={'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:[{ '@type':'ListItem',position:1,name:nav.home,item:siteOrigin()+'/'+locale},{'@type':'ListItem',position:2,name:nav[section],item:siteOrigin()+base},{'@type':'ListItem',position:3,name:entry.title,item:siteOrigin()+base+'/'+entry.slug}]};
    return <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(schema?[schema,breadcrumbs]:breadcrumbs).replace(/</g,'\\u003c')}}/>
      <SectionHero section={demo?page.demo:nav[section]} title={entry.title} body={entry.summary}/>
      <div className="shell detail">
        <Link className="back-link" href={base}><ArrowLeft size={17}/>{page.back}</Link>
        {images.length>0 ? <Gallery items={images} label={page.gallery} previous={page.previous} next={page.next}/> : demo ? <div className="project-image detail-cover"><Image src="/illustrations/architecture.webp" alt="" fill sizes="100vw" priority/></div> : null}
        <div className="detail-grid"><div><Eyebrow>{page.overview}</Eyebrow>{displayBody(entry.body)}
          {[entry.challenge,entry.solution,entry.results,entry.features,entry.technologies].filter((value):value is string=>Boolean(value)).map((value,i)=><div key={i}>{displayBody(value)}</div>)}
          {section==='projects'&&entry.url?.startsWith('https://')&&<TextLink href={entry.url}>{locale==='ka'?'პროექტის ვიდეო':locale==='ru'?'Видео проекта':'Project video'}</TextLink>}
        </div><aside className="detail-diagram"><Icon size={126} strokeWidth=".7"/><div>{[entry.confidential?null:entry.client,entry.location,entry.year,entry.category].filter(Boolean).join(' · ') || home.dimensions}</div></aside></div>
        {related.length>0 && <div className="related"><h2>{page.related}</h2>{related.map(item=><TextLink key={item.id} href={`/${locale}/${item.kind}/${item.slug}`}>{item.title}</TextLink>)}</div>}
        {siblings.length>1 && <nav className="project-pagination" aria-label={nav.projects}>{siblings[index-1] && <TextLink href={base+'/'+siblings[index-1].slug}>{page.previous}</TextLink>}{siblings[index+1] && <TextLink href={base+'/'+siblings[index+1].slug}>{page.next}</TextLink>}</nav>}
      </div>
      <ContactBand locale={locale}/>
    </>;
  }

  const [managed]=await entries('pages',locale,{slug:section});
  const title=managed?.title || (section==='privacy'?nav.privacy:page[`${section}Title`]);
  const body=managed?.summary || (section==='privacy'?'':page[`${section}Body`]);
  let children: React.ReactNode;
  if (section==='contact') {
    const [services,settings,social]=await Promise.all([entries('services',locale),entries('settings',locale),entries('social',locale)]);
    children=<div className="shell detail contact-layout"><div><Eyebrow>{home.location}</Eyebrow>{managed?.body && displayBody(managed.body)}
      {settings.map(item=><section key={item.id}><h2>{item.title}</h2>{displayBody(item.body)}{item.url && <TextLink href={item.url}>{item.summary || item.title}</TextLink>}</section>)}
      {social.map(item=>item.url && <TextLink href={item.url} key={item.id}>{item.title}</TextLink>)}</div>
      <ContactForm labels={contact} locale={locale} services={services}/></div>;
  } else if (section==='privacy') {
    children=<div className="shell detail">{managed?.body?displayBody(managed.body):privacy[locale].map(paragraph=><p className="prose" key={paragraph}>{paragraph}</p>)}</div>;
  } else if (section==='about') {
    const [team,faqs]=await Promise.all([entries('team',locale),entries('faqs',locale)]);
    const photos=await entryImages(team.map(entry=>entry.id),locale);
    children=<><div className="shell detail"><div className="detail-grid"><div><Eyebrow>{home.approach}</Eyebrow><h2>{home.approachTitle}</h2>{managed?.body && displayBody(managed.body)}
      <ol className="process-grid">{methodology.map((item,index)=><li key={item[0]}><span>{String(index+1).padStart(2,'0')}</span>{localize(item,locale)}</li>)}</ol>
    </div><div className="project-image about-image"><Image src="/illustrations/architecture.webp" alt="" fill sizes="45vw"/></div></div>
    {team.length>0 && <div className="card-grid">{team.map(entry=><EntryCard entry={entry} locale={locale} key={entry.id} image={photos.get(entry.id)?.[0]?.src}/>)}</div>}
    {faqs.map(item=><details key={item.id} className="faq"><summary>{item.title}</summary>{displayBody(item.body)}</details>)}</div><ContactBand locale={locale}/></>;
  } else if (section==='services') {
    const items=await entries(section,locale);
    children=<><div className="shell detail">{managed?.body && displayBody(managed.body)}{items.length ? <ServiceList items={items} locale={locale}/> : <p className="empty-state">{page.empty}</p>}</div><ContactBand locale={locale}/></>;
  } else {
    const query=await searchParams;
    const input=typeof query.q==='string'?query.q.trim().slice(0,100):'';
    const category=typeof query.category==='string'?query.category:'';
    const industry=typeof query.industry==='string'?query.industry:'';
    const service=typeof query.service==='string'?query.service:'';
    const all=await entries(section,locale);
    const [industryOptions,serviceOptions]=section==='projects' ? await Promise.all([entries('industries',locale),entries('services',locale)]) : [[],[]];
    const matching=all.filter(entry=>(!input||[entry.title,entry.summary,entry.location].some(value=>value?.toLocaleLowerCase(locale).includes(input.toLocaleLowerCase(locale))))&&(!category||entry.category===category));
    const items=industry||service ? (await Promise.all(matching.map(async entry=>{
      const related=await relatedEntries(entry.id,locale);
      return (!industry||related.some(item=>item.kind==='industries'&&item.slug===industry))&&(!service||related.some(item=>item.kind==='services'&&item.slug===service))?entry:null;
    }))).filter((entry):entry is Entry=>Boolean(entry)) : matching;
    const photos=await entryImages(items.map(entry=>entry.id),locale);
    children=<><div className="shell detail">{managed?.body && displayBody(managed.body)}{section==='projects' && all.length>0 && <form className="project-filters">
      <label>{page.search}<input type="search" name="q" defaultValue={input}/></label>
      <label>{nav.industries}<select name="industry" defaultValue={industry}><option value="">{page.all}</option>{industryOptions.map(item=><option key={item.slug} value={item.slug}>{item.title}</option>)}</select></label>
      <label>{nav.services}<select name="service" defaultValue={service}><option value="">{page.all}</option>{serviceOptions.map(item=><option key={item.slug} value={item.slug}>{item.title}</option>)}</select></label>
      {all.some(entry=>entry.category) && <select name="category" aria-label={page.all} defaultValue={category}><option value="">{page.all}</option>{[...new Set(all.map(entry=>entry.category).filter(Boolean))].map(item=><option key={item!}>{item}</option>)}</select>}
      <button className="button button-red" type="submit" aria-label={page.search}><Search size={18}/></button></form>}
      {items.length>0 ? <div className="card-grid">{items.map(entry=><EntryCard key={entry.id} entry={entry} locale={locale} image={photos.get(entry.id)?.[0]?.src}/>)}</div> : <p className="empty-state">{page.empty}</p>}
    </div><ContactBand locale={locale}/></>;
  }
  return <><SectionHero section={nav[section]} title={title} body={body}/>{children}</>;
}

function EntryCard({entry,locale,image}: {entry:Entry;locale:'en'|'ka'|'ru';image?:string}) {
  const demo=entry.kind==='projects' && (entry.id===entry.slug || entry.visual==='demo');
  const src=image || (demo?'/illustrations/architecture.webp':undefined);
  const href=entry.kind==='projects'||entry.kind==='industries'?`/${locale}/${entry.kind}/${entry.slug}`:entry.url;
  const content=<>{src&&<div className="project-image"><Image src={src} alt="" fill sizes="(max-width: 720px) 100vw, 50vw" unoptimized={Boolean(image)}/></div>}
    <div className="card-body">{demo && <Eyebrow>{messages[locale].page.demo}</Eyebrow>}<h2>{entry.title}</h2><p>{entry.summary}</p>{href && <ArrowUpRight size={19}/>}</div></>;
  return href?<Link href={href} className="project-card">{content}</Link>:<article className="project-card">{content}</article>;
}
