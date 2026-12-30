import type {Metadata} from 'next';
import {locales, type Locale} from '@/i18n/routing';

export const siteOrigin = () => process.env.NEXT_PUBLIC_SITE_URL || (process.env.VERCEL_URL ? 'https://'+process.env.VERCEL_URL : 'http://localhost:3000');
export const canIndex = () => process.env.ALLOW_INDEXING === 'true' && (!process.env.VERCEL_ENV || process.env.VERCEL_ENV === 'production');
export function metadata(locale:Locale,path:string,title:string,description:string): Metadata {
  return {
    metadataBase:new URL(siteOrigin()),title:`${title} | NEOSTACK`,description,
    alternates:{canonical:`/${locale}${path}`,languages:{...Object.fromEntries(locales.map(key=>[key,`/${key}${path}`])),'x-default':`/ka${path}`}},
    openGraph:{title,description,siteName:'NEOSTACK',locale:{en:'en_US',ka:'ka_GE',ru:'ru_RU'}[locale],type:'website',images:['/brand/open-graph.png']},
    robots:{index:canIndex(),follow:canIndex()},
  };
}
