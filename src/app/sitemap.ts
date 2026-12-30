import type {MetadataRoute} from 'next';
import {locales} from '@/i18n/routing';
import {entries} from '@/content/queries';
import {canIndex,siteOrigin} from '@/content/metadata';

export const dynamic='force-dynamic';
export default async function sitemap():Promise<MetadataRoute.Sitemap> {
  if (!canIndex()) return [];
  const origin=siteOrigin();
  return (await Promise.all(locales.map(async locale=>{
    const base=origin+'/'+locale;
    const fixed=['','/about','/services','/projects','/industries','/partners','/contact','/privacy'].map(path=>({url:base+path,alternates:{languages:Object.fromEntries(locales.map(value=>[value,`${origin}/${value}${path}`]))}}));
    const catalogs=await Promise.all((['services','projects','industries'] as const).map(kind=>entries(kind,locale)));
    return [...fixed,...catalogs.flat().map(entry=>({url:`${base}/${entry.kind}/${entry.slug}`,lastModified:entry.updatedAt}))];
  }))).flat();
}
