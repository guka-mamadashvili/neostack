import {getLocale} from 'next-intl/server';
import Link from 'next/link';
import {isLocale} from '@/i18n/routing';
import {messages} from '@/i18n/messages';

export default async function NotFound() {
  const current=await getLocale();
  const locale=isLocale(current)?current:'ka';
  return <section className="shell detail status-page"><span>404</span><h1>{messages[locale].page.notFound}</h1><Link className="button button-red" href={`/${locale}`}>{messages[locale].nav.home}</Link></section>;
}
