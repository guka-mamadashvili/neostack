'use client';

import {usePathname} from 'next/navigation';
import {isLocale} from '@/i18n/routing';
import {messages} from '@/i18n/messages';

export default function ErrorPage({reset}: {reset:()=>void}) {
  const current=usePathname().split('/')[1];
  const locale=isLocale(current)?current:'ka';
  return <section className="shell detail status-page"><h1>{messages[locale].page.error}</h1><button className="button button-red" type="button" onClick={reset}>{messages[locale].page.retry}</button></section>;
}
