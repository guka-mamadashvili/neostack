import Image from 'next/image';
import Link from 'next/link';
import {notFound} from 'next/navigation';
import {ArrowDown, ArrowRight, ArrowUpRight, Crosshair} from 'lucide-react';
import {Building} from '@/components/building';
import {ContactBand, Eyebrow, ServiceList, TextLink} from '@/components/site';
import {isLocale} from '@/i18n/routing';
import {messages} from '@/i18n/messages';
import {entries, entryImages} from '@/content/queries';
import {localize, methodology} from '@/content/catalog';
import {metadata, siteOrigin} from '@/content/metadata';

type Props = {params:Promise<{locale:string}>};
export const dynamic = 'force-dynamic';

export async function generateMetadata({params}:Props) {
  const {locale}=await params;
  if (!isLocale(locale)) return {};
  const [custom]=await entries('homepage',locale,{slug:'hero',limit:1});
  return metadata(locale,'',custom?.seoTitle || messages[locale].home.kicker,custom?.seoDescription || messages[locale].home.intro);
}

export default async function Home({params}:Props) {
  const {locale}=await params;
  if (!isLocale(locale)) notFound();
  const {home,nav,page}=messages[locale];
  const [services,industries,projects,partners,sections]=await Promise.all([
    entries('services',locale,{featured:true,limit:3}),entries('industries',locale,{limit:4}),
    entries('projects',locale,{featured:true,limit:2}),entries('partners',locale,{featured:true,limit:8}),entries('homepage',locale),
  ]);
  const section = (slug:string) => sections.find(entry=>entry.slug===slug);
  const hero=section('hero');
  const photos=await entryImages(projects.map(entry=>entry.id),locale);
  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify({'@context':'https://schema.org','@type':'Organization',name:'NEOSTACK',url:siteOrigin(),logo:siteOrigin()+'/brand/symbol.svg',address:{'@type':'PostalAddress',addressCountry:'GE'}}).replace(/</g,'\\u003c')}}/>
    <section className="hero">
      <div className="shell hero-main">
        <div className="hero-copy">
          <Eyebrow>{home.kicker}</Eyebrow>
          <h1>{hero?.title || <>{home.line1}<br/>{home.line2}<br/><em>{home.line3}</em></>}</h1>
          <p>{hero?.summary || home.intro}</p>
          <div className="hero-actions">
            <Link href={`/${locale}/services`} className="button button-red">{home.explore}<ArrowUpRight size={17}/></Link>
            <Link href={`/${locale}/contact`} className="button button-outline">{home.talk}<ArrowRight size={17}/></Link>
          </div>
        </div>
        <Building labels={home}/>
      </div>
      <div className="shell hero-strip"><Link href="#capabilities"><ArrowDown size={15}/>{home.scroll}</Link><span><Crosshair size={15}/>{home.location}</span></div>
    </section>

    <section id="capabilities" className="shell editorial-section capabilities">
      <div className="section-intro"><Eyebrow>{home.capabilities}</Eyebrow><h2>{section('capabilities')?.title || home.servicesTitle}</h2><p>{section('capabilities')?.summary || home.servicesBody}</p><TextLink href={`/${locale}/services`}>{home.allServices}</TextLink></div>
      {services.length>0 && <ServiceList items={services} locale={locale}/>}
    </section>

    {projects.length>0 && <section className="editorial-section home-projects"><div className="shell">
      <div className="section-heading-row"><h2>{home.featured}</h2><TextLink href={`/${locale}/projects`}>{nav.projects}</TextLink></div>
      {projects.map(project=>{
        const illustrative=project.id===project.slug || project.visual==='demo';
        const cover=photos.get(project.id)?.[0];
        const src=cover?.src || (illustrative?'/illustrations/architecture.webp':undefined);
        return <Link className={`feature-project${src?'':' no-cover'}`} key={project.id} href={`/${locale}/projects/${project.slug}`}>
          {src&&<div className="project-image"><Image src={src} alt={cover?.alt || ''} fill sizes="(max-width: 720px) 100vw, 75vw" unoptimized={Boolean(cover)}/></div>}
          <div>{illustrative && <Eyebrow>{page.demo}</Eyebrow>}<h3>{project.title}</h3><p>{project.summary}</p></div><ArrowUpRight size={24}/>
        </Link>;
      })}
    </div></section>}

    {industries.length>0 && <section className="shell editorial-section sectors">
      <div className="section-intro"><Eyebrow>{home.sectors}</Eyebrow><h2>{section('industries')?.title || home.sectorsTitle}</h2><p>{section('industries')?.summary || home.sectorsBody}</p><TextLink href={`/${locale}/industries`}>{nav.industries}</TextLink></div>
      <div className="sector-list">{industries.map(entry=><Link key={entry.id} href={`/${locale}/industries/${entry.slug}`}>{entry.title}<ArrowUpRight size={19}/></Link>)}</div>
    </section>}

    <section className="process-section"><div className="shell editorial-section">
      <div className="section-intro"><Eyebrow>{home.approach}</Eyebrow><h2>{section('methodology')?.title || home.approachTitle}</h2></div>
      <ol className="process-grid">{methodology.map((step,index)=><li key={step[0]}><span>{String(index+1).padStart(2,'0')}</span>{localize(step,locale)}</li>)}</ol>
    </div></section>

    {partners.length>0 && <section className="shell editorial-section"><div className="section-heading-row"><h2>{nav.partners}</h2><TextLink href={`/${locale}/partners`}>{nav.partners}</TextLink></div><div className="sector-list">{partners.map(partner=><span key={partner.id}>{partner.title}</span>)}</div></section>}
    <ContactBand locale={locale}/>
  </>;
}
