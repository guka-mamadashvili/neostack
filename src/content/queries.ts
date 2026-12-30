import {alias} from 'drizzle-orm/pg-core';
import {and, asc, eq, inArray} from 'drizzle-orm';
import {db} from '@/db';
import {content, contentMedia, media, mediaTranslation, relation, translation} from '@/db/schema';
import type {Locale} from '@/i18n/routing';
import {industries, localize, services} from './catalog';

export type Kind = typeof content.kind.enumValues[number];
export type Entry = typeof content.$inferSelect & Omit<typeof translation.$inferSelect,'createdAt'|'updatedAt'>;
export type LocalImage = {id:string; src:string; alt:string; width:number; height:number};

export function fixturesAllowed() {
  return process.env.VERCEL_ENV !== 'production' && process.env.ALLOW_DEVELOPMENT_FIXTURES === 'true';
}

export function fixtures(kind: Kind, locale: Locale): Entry[] {
  const records = kind==='services' ? services.map(([slug,visual,title,summary,body]) => ({slug,visual,title,summary,body}))
    : kind==='industries' ? industries.map(([slug,title,summary]) => ({slug,visual:'engineering',title,summary,body:summary}))
    : kind==='projects' ? [{slug:'commercial-building-study',visual:'engineering',title:['Commercial building systems study','კომერციული შენობის სისტემების კვლევა','Проектный пример коммерческого здания'] as const,summary:['An illustrative study of a coordinated security, network and automation design.','უსაფრთხოების, ქსელისა და ავტომატიზაციის ერთიანი პროექტირების მაგალითი.','Иллюстративный пример согласованного проектирования безопасности, сети и автоматизации.'] as const,body:['The reference layout places distribution and control equipment on three levels and combines pathways into a shared riser.','საილუსტრაციო განლაგება გამანაწილებელ და მართვის მოწყობილობებს სამ დონეზე ათავსებს და მარშრუტებს საერთო ვერტიკალურ არხში აერთიანებს.','В примере распределительное оборудование и средства управления расположены на трёх уровнях, а трассы объединены в общей шахте.'] as const}]
    : [];
  return records.map(({slug,visual,title,summary,body},index) => ({
    kind, id:slug, contentId:slug, slug, locale, title:localize(title,locale), summary:localize(summary,locale), body:localize(body,locale),
    category:null,client:null,confidential:false,year:null,url:null,visual,sort:index,featured:index<3,published:true,
    location:null,challenge:null,solution:null,results:null,features:null,technologies:null,seoTitle:null,seoDescription:null,createdAt:new Date(0),updatedAt:new Date(0),
  }));
}

export async function entries(kind: Kind, locale: Locale, options?: {limit?:number; slug?:string; featured?:boolean}): Promise<Entry[]> {
  const useFixtures=fixturesAllowed()&&(kind==='services'||kind==='industries'||kind==='projects');
  if (process.env.DATABASE_URL) {
    const rows = await db().select().from(content).innerJoin(translation,and(eq(translation.contentId,content.id),eq(translation.locale,locale)))
      .where(and(eq(content.kind,kind),eq(content.published,true),options?.slug?eq(content.slug,options.slug):undefined,options?.featured?eq(content.featured,true):undefined))
      .orderBy(asc(content.sort),asc(content.slug)).limit(options?.limit ?? 500);
    if (rows.length || !useFixtures) return rows.map(({content,content_translations}) => ({...content_translations,...content}));
    const managed = await db().select({id:content.id}).from(content).where(and(eq(content.kind,kind),options?.slug?eq(content.slug,options.slug):undefined)).limit(1);
    if (managed.length) return [];
  }
  return useFixtures ? fixtures(kind,locale).filter(entry => (!options?.slug || entry.slug === options.slug) && (!options?.featured || entry.featured)).slice(0,options?.limit ?? 500) : [];
}

export async function entryImages(ids: string[], locale:Locale): Promise<Map<string,LocalImage[]>> {
  const valid = ids.filter(id=>/^[0-9a-f-]{36}$/i.test(id));
  const result = new Map<string,LocalImage[]>();
  if (!process.env.DATABASE_URL || !valid.length) return result;
  const rows = await db().select().from(contentMedia).innerJoin(media,and(eq(media.id,contentMedia.mediaId),eq(media.status,'ready')))
    .leftJoin(mediaTranslation,and(eq(mediaTranslation.mediaId,media.id),eq(mediaTranslation.locale,locale)))
    .where(inArray(contentMedia.contentId,valid)).orderBy(asc(contentMedia.sort));
  for (const row of rows) {
    const key = row.content_media.contentId;
    const images = result.get(key) ?? [];
    images.push({id:row.media.id,src:'/api/media/'+row.media.id,alt:row.media_translations?.alt ?? '',width:row.media.width ?? 1200,height:row.media.height ?? 800});
    result.set(key,images);
  }
  return result;
}

export async function relatedEntries(id: string, locale:Locale) {
  if (!process.env.DATABASE_URL || !/^[0-9a-f-]{36}$/i.test(id)) return [];
  const source = alias(content,'source');
  const rows = await db().select({entry:content,copy:translation}).from(relation)
    .innerJoin(source,eq(source.id,relation.sourceId))
    .innerJoin(content,eq(content.id,relation.targetId))
    .innerJoin(translation,and(eq(translation.contentId,content.id),eq(translation.locale,locale)))
    .where(and(eq(source.id,id),eq(content.published,true))).orderBy(asc(content.sort));
  return rows.map(({entry,copy})=>({...copy,...entry}));
}
