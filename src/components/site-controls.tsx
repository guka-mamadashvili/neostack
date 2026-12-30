'use client';

import Link from 'next/link';
import {usePathname,useRouter} from 'next/navigation';
import {ArrowUpRight, ChevronDown, Globe2, Menu, Moon, Sun, X} from 'lucide-react';
import {useTheme} from 'next-themes';
import {useEffect, useRef, useState, useSyncExternalStore} from 'react';
import {Brand} from './brand';
import type {Locale} from '@/i18n/routing';
import type {messages} from '@/i18n/messages';

type Labels = typeof messages.en.nav;
const paths = ['about','services','projects','industries','partners','contact'] as const;
const languages = {ka:'ქართული', en:'English', ru:'Русский'};
export type NavItem={href:string;label:string};
const subscribe=()=>()=>{};

function ThemeControl({labels}: {labels: Labels}) {
  const {theme, setTheme} = useTheme();
  const mounted=useSyncExternalStore(subscribe,()=>true,()=>false);
  return <details className="control theme-control">
    <summary aria-label={labels.theme}><Sun className="sun" size={17}/><Moon className="moon" size={17}/></summary>
    <div className="control-menu">{(['dark','light','system'] as const).map(value =>
      <button key={value} type="button" onClick={event => {
        setTheme(value);
        event.currentTarget.closest('details')!.open = false;
      }} aria-pressed={mounted && theme === value}>{labels[value]}</button>)}</div>
  </details>;
}

export function SiteHeader({locale, labels, navigation}: {locale: Locale; labels: Labels; navigation?:NavItem[]}) {
  const pathname = usePathname();
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [menuOpen,setMenuOpen] = useState(false);
  const remainder = pathname.replace(/^\/(ka|en|ru)(?=\/|$)/,'');
  useEffect(() => {
    if (!menuOpen) return;
    const modal = dialog.current;
    modal?.showModal();
    return () => modal?.close();
  }, [menuOpen]);

  const links=navigation?.length?navigation:paths.map(path=>({href:`/${locale}/${path}`,label:labels[path]}));
  const items=links.map(({href,label}) => <Link key={href+label} href={href} onClick={() => setMenuOpen(false)} aria-current={pathname===href||pathname.startsWith(href+'/') ? 'page' : undefined}>{label}</Link>);
  return <header className="site-header">
    <div className="shell header-inner">
      <Link href={`/${locale}`} aria-label={`NEOSTACK · ${labels.home}`}><Brand/></Link>
      <nav className="desktop-nav" aria-label={labels.menu}>{items}</nav>
      <div className="header-controls">
        <details className="control">
          <summary aria-label={`${labels.language} · ${locale.toUpperCase()}`}><Globe2 size={16}/><span>{locale.toUpperCase()}</span><ChevronDown size={11}/></summary>
          <div className="control-menu">{(Object.keys(languages) as Locale[]).map(value =>
            <Link href={`/${value}${remainder}`} key={value} hrefLang={value} lang={value} aria-current={value === locale ? 'true' : undefined} onClick={event => {
              document.cookie = `NEXT_LOCALE=${value}; Path=/; Max-Age=31536000; SameSite=Lax`;
              const search = window.location.search;
              if (search) {
                event.preventDefault();
                router.push(`/${value}${remainder}${search}`);
              }
              event.currentTarget.closest('details')!.open = false;
            }}>{languages[value]}</Link>)}</div>
        </details>
        <ThemeControl labels={labels}/>
        <Link className="button button-red header-cta" href={`/${locale}/contact`}>{labels.contact}<ArrowUpRight size={15}/></Link>
        <button className="menu-trigger" type="button" ref={trigger} aria-label={labels.menu} aria-expanded={menuOpen} onClick={() => setMenuOpen(true)}><Menu size={22}/></button>
      </div>
    </div>
    <dialog className="mobile-nav" ref={dialog} onClose={() => {setMenuOpen(false); trigger.current?.focus();}} aria-label={labels.menu}>
      <div className="mobile-nav-head"><Brand/><button type="button" aria-label={labels.menu} onClick={() => setMenuOpen(false)}><X size={24}/></button></div>
      <nav><Link href={`/${locale}`} onClick={() => setMenuOpen(false)}>{labels.home}</Link>{items}</nav>
    </dialog>
  </header>;
}
