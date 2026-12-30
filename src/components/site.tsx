import Link from 'next/link';
import {ArrowRight, ArrowUpRight, Building2, Cable, Camera, CircuitBoard, Compass, Cpu, Flame, LockKeyhole, Network, Radio, Shield, Workflow} from 'lucide-react';
import {Brand} from './brand';
import type {Locale} from '@/i18n/routing';
import {messages} from '@/i18n/messages';
import type {Entry} from '@/content/queries';
import type {NavItem} from './site-controls';

export const visualIcons = {network:Network, security:Shield, automation:Cpu, safety:Flame, engineering:Compass};
const serviceIcons = {'structured-cabling':Cable,'video-surveillance':Camera,'access-control':LockKeyhole,'building-management':CircuitBoard,'wireless-infrastructure':Radio};

export function Eyebrow({children}: {children:React.ReactNode}) {
  return <span className="eyebrow"><i aria-hidden="true"/>{children}</span>;
}

export function ServiceList({items,locale}: {items:Entry[];locale:Locale}) {
  return <div className="service-list">{items.map(item=>{
    const Icon = serviceIcons[item.slug as keyof typeof serviceIcons] || visualIcons[item.visual as keyof typeof visualIcons] || Workflow;
    return <Link className="service-row" href={`/${locale}/services/${item.slug}`} key={item.id}>
      <span className="service-icon"><Icon size={23} strokeWidth={1.55}/></span>
      <span className="service-copy"><strong>{item.title}</strong><span>{item.summary}</span></span>
      <ArrowUpRight className="service-arrow" size={23} strokeWidth={1.5}/>
    </Link>;
  })}</div>;
}

export function ContactBand({locale}: {locale:Locale}) {
  const {home}=messages[locale];
  return <section className="contact-band"><div className="shell contact-band-inner">
    <div><h2>{home.cta}</h2><p>{home.ctaBody}</p></div>
    <Link href={`/${locale}/contact`} className="button button-inverse">{home.talk}<ArrowUpRight size={17}/></Link>
  </div></section>;
}

export function Footer({locale,navigation}: {locale:Locale;navigation?:NavItem[]}) {
  const {nav,home}=messages[locale];
  return <footer className="site-footer"><div className="shell">
    <div className="footer-main"><div><Link href={`/${locale}`} aria-label={`NEOSTACK · ${nav.home}`}><Brand/></Link><p>{home.intro}</p></div>
      <nav aria-label={nav.menu}>{(navigation?.length?navigation:(['about','services','projects','industries','partners','contact'] as const).map(key=>({href:`/${locale}/${key}`,label:nav[key]}))).map(({href,label})=><Link key={href+label} href={href}>{label}</Link>)}</nav>
    </div>
    <div className="footer-end"><span>© {new Date().getFullYear()} NEOSTACK</span><span>{home.location}</span><Link href={`/${locale}/privacy`}>{nav.privacy}</Link></div>
  </div></footer>;
}

export function TextLink({href,children}: {href:string;children:React.ReactNode}) {
  return <Link className="text-link" href={href}>{children}<ArrowRight size={17}/></Link>;
}

export function SectionHero({section,title,body}: {section:string;title:string;body:string}) {
  return <div className="section-hero"><div className="shell"><Eyebrow>{section}</Eyebrow><h1>{title}</h1><p>{body}</p><Building2 aria-hidden="true" className="section-mark" strokeWidth=".35"/></div></div>;
}
