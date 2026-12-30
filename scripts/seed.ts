import {eq} from 'drizzle-orm';
import {db,database} from '../src/db';
import {content,relation,translation} from '../src/db/schema';
import {fixtures,type Kind} from '../src/content/queries';
import {locales} from '../src/i18n/routing';

async function main(){
  if(process.env.VERCEL_ENV==='production'||process.env.ALLOW_DEVELOPMENT_FIXTURES!=='true') throw new Error('Seed only into an isolated development database');
  const kinds:Kind[]=['services','industries','projects'];
  await db().transaction(async tx=>{
    const ids=new Map<string,string>();
    for(const kind of kinds){
      for(const entry of fixtures(kind,'en')){
        const [inserted]=await tx.insert(content).values({
          kind,slug:entry.slug,visual:kind==='projects'?'demo':entry.visual,sort:entry.sort,published:true,featured:entry.featured,
        }).onConflictDoNothing().returning({id:content.id});
        if(!inserted) continue;
        ids.set(entry.slug,inserted.id);
        for(const locale of locales){
          const copy=fixtures(kind,locale).find(item=>item.slug===entry.slug)!;
          await tx.insert(translation).values({contentId:inserted.id,locale,title:copy.title,summary:copy.summary,body:copy.body});
        }
      }
    }
    const source=ids.get('commercial-building-study');
    if(source) for(const key of ['commercial','structured-cabling','building-management','access-control']){
      const target=ids.get(key);
      if(target) await tx.insert(relation).values({sourceId:source,targetId:target}).onConflictDoNothing();
    }
  });
  const [project]=await db().select({id:content.id}).from(content).where(eq(content.slug,'commercial-building-study')).limit(1);
  console.log(project?'Development catalog and illustrative study available.':'Development catalog seeded.');
}
main().catch(()=>{console.error('Development seed failed');process.exitCode=1;}).finally(()=>database().pool.end());
