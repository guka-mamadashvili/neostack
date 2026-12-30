import Image from 'next/image';
import Link from 'next/link';
import {notFound} from 'next/navigation';
import {and,asc,count,desc,eq,ilike,inArray,or} from 'drizzle-orm';
import {ArrowLeft,ArrowRight,Download,Plus} from 'lucide-react';
import {z} from 'zod';
import {adminLanguage} from '@/admin/locale';
import {adminLabels} from '@/admin/labels';
import {ContentEditor} from '@/admin/editor';
import {Confirm,InquiryEditor,NewAdministrator} from '@/admin/client';
import {MediaLibrary} from '@/admin/media-ui';
import {deleteInquiry,updateAdministrator} from '@/admin/actions';
import {tbilisi} from '@/admin/format';
import {contentRoles,inquiryRoles,requireAdministrator} from '@/auth/access';
import {Button} from '@/components/ui/button';
import {renderRichText} from '@/content/rich-text';
import {db} from '@/db';
import {activity,content,contentKind,contentMedia,inquiry,inquiryNote,inquiryState,media,mediaTranslation,relation,role,translation,user} from '@/db/schema';

type Search=Record<string,string|string[]|undefined>;
type Props={params:Promise<{section:string;path?:string[]}>;searchParams:Promise<Search>};
type Language=Awaited<ReturnType<typeof adminLanguage>>;
const string=(value:Search[string])=>typeof value==='string'?value:'';
const phrases=(locale:string,en:string,ka:string)=>locale==='ka'?ka:en;
const statuses={en:['New','In progress','Contacted','Completed','Archived','Spam'],ka:['ახალი','მიმდინარე','დაკავშირებული','დასრულებული','არქივში','სპამი']};
const statusName=(status:typeof inquiry.status.enumValues[number],locale:'ka'|'en')=>statuses[locale][inquiryState.enumValues.indexOf(status)];

export default async function AdminSectionPage({params,searchParams}:Props) {
  const {section,path=[]}=await params;
  const language=await adminLanguage();
  const {labels,locale}=language;
  const query=await searchParams;
  const translate=(en:string,ka:string)=>phrases(locale,en,ka);
  if(section==='messages')return <Inbox path={path} search={query} language={language}/>;
  if(section==='media' && !path.length) {
    await requireAdministrator(contentRoles);
    const [files,translations,usage]=await Promise.all([
      db().select().from(media).orderBy(desc(media.createdAt)).limit(100),
      db().select().from(mediaTranslation),
      db().select({id:contentMedia.mediaId,total:count()}).from(contentMedia).groupBy(contentMedia.mediaId),
    ]);
    const items=files.map(file=>({...file,usage:usage.find(item=>item.id===file.id)?.total??0,alt:{
      ka:translations.find(item=>item.mediaId===file.id&&item.locale==='ka')?.alt??'',
      en:translations.find(item=>item.mediaId===file.id&&item.locale==='en')?.alt??'',
      ru:translations.find(item=>item.mediaId===file.id&&item.locale==='ru')?.alt??'',
    }}));
    return <><Title title={labels.media}/><MediaLibrary items={items} labels={labels} locale={locale}/></>;
  }
  if(section==='activity' && !path.length) {
    await requireAdministrator(['SUPER_ADMIN']);
    const rows=await db().select().from(activity).leftJoin(user,eq(user.id,activity.actorId)).orderBy(desc(activity.createdAt)).limit(100);
    return <><Title title={labels.activity}/><div className="admin-pane">{rows.length?rows.map(({activity_logs:row,users})=><div className="admin-line" key={row.id}><span>{row.action} · {row.resource} · {users?.name}</span><time>{tbilisi(row.createdAt,locale)}</time></div>):<p>{labels.empty}</p>}</div></>;
  }
  if(section==='users' && !path.length) {
    const actor=await requireAdministrator(['SUPER_ADMIN']);
    const rows=await db().select().from(user).orderBy(asc(user.name));
    return <><Title title={labels.users}/><section className="admin-pane"><h2>{labels.new}</h2><NewAdministrator labels={labels} locale={locale}/></section>
      <section className="admin-pane admin-users">{rows.map(row=><form action={updateAdministrator} className="user-row" key={row.id}>
        <input type="hidden" name="id" value={row.id}/><div><strong>{row.name}</strong><p>{row.email}</p></div>
        <label>{labels.role}<select name="role" defaultValue={row.role} disabled={row.id===actor.id}>{role.enumValues.map(value=><option key={value}>{value}</option>)}</select></label>
        <label className="check-label"><input name="active" type="checkbox" defaultChecked={row.active} disabled={row.id===actor.id}/>{labels.active}</label>
        {row.id!==actor.id&&<Button variant="outline" type="submit">{labels.save}</Button>}
      </form>)}</section></>;
  }
  const parsed=z.enum(contentKind.enumValues).safeParse(section);
  if(!parsed.success || path.length>2)notFound();
  const kind=parsed.data;
  await requireAdministrator(kind==='settings'?['SUPER_ADMIN']:contentRoles);
  const sectionTitle=labels[kind as keyof typeof adminLabels.en];
  const base='/admin/'+kind;
  if(path.length===0) {
    const items=await db().select().from(content).where(eq(content.kind,kind)).orderBy(asc(content.sort),asc(content.slug)).limit(500);
    const copies=items.length?await db().select().from(translation).where(inArray(translation.contentId,items.map(item=>item.id))):[];
    const filtered=items.filter(item=>!query.q||[item.slug,...copies.filter(copy=>copy.contentId===item.id).map(copy=>copy.title)].join(' ').toLowerCase().includes(string(query.q).toLowerCase()));
    return <><Title title={sectionTitle} action={<Button asChild><Link href={base+'/new'}><Plus size={17}/>{labels.new}</Link></Button>}/>
      <form className="admin-search"><label>{labels.search}<input type="search" name="q" defaultValue={string(query.q)}/></label><Button type="submit" variant="outline">{labels.search}</Button></form>
      <div className="admin-pane admin-table-wrap"><table className="admin-table"><thead><tr><th>{labels.title}</th><th>{translate('Status','სტატუსი')}</th><th>{translate('Translations','თარგმანები')}</th><th>{translate('Updated','განახლება')}</th></tr></thead><tbody>
        {filtered.map(item=>{
          const texts=copies.filter(copy=>copy.contentId===item.id);
          return <tr key={item.id}><td><Link href={base+'/'+item.id}>{texts.find(copy=>copy.locale===locale)?.title || texts.find(copy=>copy.title)?.title || item.slug}<small>{item.slug}</small></Link></td>
            <td><span className={item.published?'badge published':'badge'}>{item.published?labels.publish:labels.draft}</span></td>
            <td>{texts.filter(copy=>copy.title&&copy.summary).length} / 3</td><td>{tbilisi(item.updatedAt,locale)}</td></tr>;
        })}
        {filtered.length===0&&<tr><td colSpan={4}>{labels.empty}</td></tr>}
      </tbody></table></div>
    </>;
  }
  const [id,sub]=path;
  if(id!=='new' && !z.uuid().safeParse(id).success || sub&&sub!=='preview')notFound();
  const [entry]=id==='new'?[]:await db().select().from(content).where(and(eq(content.id,id),eq(content.kind,kind)));
  if(id!=='new' && !entry)notFound();
  const [copies,mediaOptions,relationOptions,gallery,related]=await Promise.all([
    entry?db().select().from(translation).where(eq(translation.contentId,id)):[],
    db().select({id:media.id,title:media.filename,width:media.width,height:media.height}).from(media).where(eq(media.status,'ready')).orderBy(desc(media.createdAt)).limit(300),
    db().select({id:content.id,title:content.slug}).from(content).where(inArray(content.kind,['services','projects','industries'])).orderBy(asc(content.slug)).limit(500),
    entry?db().select().from(contentMedia).where(eq(contentMedia.contentId,id)).orderBy(asc(contentMedia.sort)):[],
    entry?db().select().from(relation).where(eq(relation.sourceId,id)):[],
  ]);
  if(sub==='preview') {
    if(!entry)notFound();
    const preview=string(query.locale);
    const copy=copies.find(value=>value.locale===preview) || copies.find(value=>value.locale===locale) || copies[0];
    return <><Title title={copy?.title || entry.slug} parent={base+'/'+id} action={<div className="flex-field">{(['ka','en','ru'] as const).map(value=><Button variant="outline" asChild key={value}><Link href={`${base}/${id}/preview?locale=${value}`}>{value.toUpperCase()}</Link></Button>)}</div>}/>
      <div className="admin-pane"><p className="badge">{entry.published?labels.publish:labels.draft}</p><p>{copy?.summary}</p><div className="prose" dangerouslySetInnerHTML={{__html:renderRichText(copy?.body??'')}}/>
        <div className="media-grid">{gallery.map(({mediaId})=>{const image=mediaOptions.find(option=>option.id===mediaId);return image?<Image key={mediaId} src={'/api/media/'+mediaId} alt="" width={image.width??640} height={image.height??480} unoptimized/>:null;})}</div></div></>;
  }
  return <><Title title={entry?copies.find(copy=>copy.locale===locale)?.title || entry.slug:labels.new} parent={base}/><ContentEditor
    key={entry?.id??'new'} kind={kind} entry={entry} translations={copies} selectedMedia={gallery.map(item=>item.mediaId)}
    media={mediaOptions} relations={relationOptions.filter(option=>option.id!==id)} selectedRelations={related.map(item=>item.targetId)} labels={labels} locale={locale} saved={query.saved==='1'}/></>;
}

function Title({title,parent,action}: {title:string;parent?:string;action?:React.ReactNode}) {
  return <div className="admin-page-top"><div>{parent&&<Link href={parent} className="admin-back" aria-label="Back"><ArrowLeft size={18}/></Link>}<h1>{title}</h1></div>{action}</div>;
}

async function Inbox({path,search,language}: {path:string[];search:Search;language:Language}) {
  await requireAdministrator(inquiryRoles);
  const {labels,locale}=language;
  const translate=(en:string,ka:string)=>phrases(locale,en,ka);
  if(path.length>1)notFound();
  if(path.length) {
    const id=z.uuid().safeParse(path[0]);
    if(!id.success)notFound();
    const [item]=await db().select().from(inquiry).where(eq(inquiry.id,id.data));
    if(!item)notFound();
    const [notes,users]=await Promise.all([
      db().select().from(inquiryNote).leftJoin(user,eq(user.id,inquiryNote.authorId)).where(eq(inquiryNote.inquiryId,id.data)).orderBy(desc(inquiryNote.createdAt)),
      db().select({id:user.id,name:user.name}).from(user).where(and(eq(user.active,true),inArray(user.role,inquiryRoles))).orderBy(asc(user.name)),
    ]);
    return <><Title title={item.name} parent="/admin/messages"/><div className="admin-inquiry-grid">
      <article className="admin-pane"><div className="admin-line"><strong>{item.company}</strong><time>{tbilisi(item.createdAt,locale)}</time></div>
        <div className="inquiry-meta"><a href={'mailto:'+item.email}>{item.email}</a>{item.phone&&<a href={'tel:'+item.phone.replace(/[^0-9+]/g,'')}>{item.phone}</a>}
          <span>{[item.service,item.projectType,item.locale.toUpperCase(),item.source].filter(Boolean).join(' · ')}</span></div>
        <p className="inquiry-message">{item.message}</p>
        {notes.length>0 && <section><h2>{translate('Internal notes','შიდა შენიშვნები')}</h2>{notes.map(({inquiry_notes:note,users})=><article className="admin-line note" key={note.id}><div><strong>{users?.name}</strong><p>{note.body}</p></div><time>{tbilisi(note.createdAt,locale)}</time></article>)}</section>}
      </article>
      <div className="admin-pane"><InquiryEditor id={item.id} read={item.read} status={item.status} assigneeId={item.assigneeId} users={users} labels={labels} locale={locale}/><div className="editor-bottom"><Confirm action={deleteInquiry} values={{id:item.id}} locale={locale}>{labels.delete}</Confirm></div></div></div></>;
  }
  const filter=string(search.q).trim().slice(0,100);
  const status=z.enum(inquiryState.enumValues).safeParse(search.status);
  const page=Math.min(500,Math.max(1,Number.parseInt(string(search.page),10)||1));
  const sort=search.sort==='old'?'old':'new';
  const read=search.read==='unread';
  const where=and(status.success?eq(inquiry.status,status.data):undefined,read?eq(inquiry.read,false):undefined,filter?or(ilike(inquiry.name,`%${filter}%`),ilike(inquiry.email,`%${filter}%`),ilike(inquiry.company,`%${filter}%`)):undefined);
  const [items,[{total}]]=await Promise.all([
    db().select().from(inquiry).where(where).orderBy(sort==='old'?asc(inquiry.createdAt):desc(inquiry.createdAt)).limit(25).offset((page-1)*25),
    db().select({total:count()}).from(inquiry).where(where),
  ]);
  const href=(newPage:number)=>'/admin/messages?'+new URLSearchParams({q:filter,status:status.success?status.data:'',sort,read:read?'unread':'',page:String(newPage)});
  return <><Title title={labels.messages} action={<Button asChild variant="outline"><Link href="/api/admin/export" prefetch={false}><Download size={16}/>CSV</Link></Button>}/>
    <form className="admin-search"><label>{labels.search}<input name="q" defaultValue={filter} type="search"/></label>
      <label>{translate('Status','სტატუსი')}<select name="status" defaultValue={status.success?status.data:''}><option value="">{translate('All statuses','ყველა სტატუსი')}</option>{inquiryState.enumValues.map(value=><option key={value} value={value}>{statusName(value,locale)}</option>)}</select></label>
      <label>{translate('Read state','წაკითხვის სტატუსი')}<select name="read" defaultValue={read?'unread':''}><option value="">{translate('All messages','ყველა შეტყობინება')}</option><option value="unread">{translate('Unread','წაუკითხავი')}</option></select></label>
      <label>{translate('Sort','დალაგება')}<select name="sort" defaultValue={sort}><option value="new">{translate('Newest first','ჯერ ახალი')}</option><option value="old">{translate('Oldest first','ჯერ ძველი')}</option></select></label><Button type="submit" variant="outline">{labels.search}</Button></form>
    <div className="admin-pane admin-table-wrap"><table className="admin-table"><thead><tr><th>{labels.name}</th><th>{translate('Status','სტატუსი')}</th><th>{translate('Service','სერვისი')}</th><th>{translate('Received','მიღებული')}</th></tr></thead><tbody>
      {items.map(item=><tr key={item.id}><td><Link href={'/admin/messages/'+item.id}>{!item.read&&<i className="unread-dot" aria-label={translate('Unread','წაუკითხავი')}/>} {item.name}<small>{item.email}</small></Link></td><td><span className="badge">{statusName(item.status,locale)}</span></td><td>{item.service || '—'}</td><td>{tbilisi(item.createdAt,locale)}</td></tr>)}
      {!items.length&&<tr><td colSpan={4}>{labels.empty}</td></tr>}
    </tbody></table></div>
    <div className="admin-pagination">{page>1&&<Button asChild variant="outline"><Link href={href(page-1)} aria-label={translate('Previous page','წინა გვერდი')}><ArrowLeft size={16}/></Link></Button>}<span>{page} / {Math.max(1,Math.ceil(total/25))}</span>{page*25<total&&<Button asChild variant="outline"><Link href={href(page+1)} aria-label={translate('Next page','შემდეგი გვერდი')}><ArrowRight size={16}/></Link></Button>}</div>
  </>;
}
