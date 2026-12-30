'use server';

import {cookies,headers} from 'next/headers';
import {redirect} from 'next/navigation';
import {revalidatePath} from 'next/cache';
import {and,eq,inArray} from 'drizzle-orm';
import {z} from 'zod';
import {contentRoles,inquiryRoles,requireAdministrator} from '@/auth/access';
import {getAuth} from '@/auth/config';
import {createUser} from '@/auth/provision';
import {db} from '@/db';
import {activity,content,contentKind,contentMedia,inquiry,inquiryNote,inquiryState,media,relation,role,session,translation,user} from '@/db/schema';
import {locales} from '@/i18n/routing';

const value=(form:FormData,key:string)=>String(form.get(key) ?? '').trim();
const kindInput=z.enum(contentKind.enumValues);
const idInput=z.uuid();
const limit=(form:FormData,key:string,size:number)=>z.string().max(size).parse(value(form,key));
const message=(status:string)=>({status});
const invalidate=()=>{
  revalidatePath('/admin','layout');
  revalidatePath('/[locale]','layout');
};
function list(value:string) {
  return z.array(z.uuid()).max(60).parse([...new Set(value.split(/[\s,]+/).filter(Boolean))]);
}

export async function setAdminLocale(form:FormData) {
  const locale=z.enum(['ka','en']).parse(value(form,'locale'));
  (await cookies()).set('admin-locale',locale,{sameSite:'lax',maxAge:31536000,path:'/admin'});
  revalidatePath('/admin','layout');
}
export async function saveContent(_previous:unknown,form:FormData) {
  const actor=await requireAdministrator(contentRoles);
  const kind=kindInput.safeParse(value(form,'kind'));
  if(!kind.success || kind.data==='settings'&&actor.role!=='SUPER_ADMIN') return message('forbidden');
  const target=kind.data;
  let id='';
  try {
    const current=value(form,'id');
    if(current) idInput.parse(current);
    const slug=z.string().min(1).max(100).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).parse(value(form,'slug'));
    const url=limit(form,'url',400);
    if(url && !/^https:\/\/[^\s]+$|^\/(?!\/)[a-z0-9\-/#?=&]*$|^mailto:[^\s@]+@[^\s@]+$|^tel:\+?[0-9 -]+$/i.test(url)) return message('invalid-url');
    const published=value(form,'published')==='on';
    const copies=locales.map(locale=>({locale,title:limit(form,locale+'-title',160),summary:limit(form,locale+'-summary',450),body:limit(form,locale+'-body',40000),
      location:limit(form,locale+'-location',160),challenge:limit(form,locale+'-challenge',5000),solution:limit(form,locale+'-solution',5000),
      results:limit(form,locale+'-results',5000),features:limit(form,locale+'-features',5000),technologies:limit(form,locale+'-technologies',5000),
      seoTitle:limit(form,locale+'-seoTitle',150),seoDescription:limit(form,locale+'-seoDescription',320)}));
    if(!copies.some(copy=>copy.title)) return message('title-required');
    if(published && copies.some(copy=>!copy.title||!copy.summary)) return message('translations-required');
    const mediaIds=list(value(form,'mediaIds'));
    const relatedIds=list(value(form,'relatedIds'));
    const year=value(form,'year');
    const values={
      kind:target,slug,url:url||null,category:limit(form,'category',100),client:limit(form,'client',150),confidential:value(form,'confidential')==='on',
      year:year?z.coerce.number().int().min(1900).max(2200).parse(year):null,visual:limit(form,'visual',40),published,featured:value(form,'featured')==='on',
      sort:z.coerce.number().int().min(-10000).max(10000).parse(value(form,'sort')),updatedAt:new Date(),
    };
    await db().transaction(async tx=>{
      const [record]=current?await tx.update(content).set(values).where(and(eq(content.id,current),eq(content.kind,target))).returning({id:content.id}):await tx.insert(content).values(values).returning({id:content.id});
      if(!record)throw new Error('Record missing');
      id=record.id;
      for(const copy of copies) await tx.insert(translation).values({contentId:id,...copy})
        .onConflictDoUpdate({target:[translation.contentId,translation.locale],set:{...copy,updatedAt:new Date()}});
      if(mediaIds.length){
        const files=await tx.select({id:media.id}).from(media).where(and(inArray(media.id,mediaIds),eq(media.status,'ready'))).for('share');
        if(files.length!==mediaIds.length)throw new Error('Media unavailable');
      }
      await tx.delete(contentMedia).where(eq(contentMedia.contentId,id));
      if(mediaIds.length)await tx.insert(contentMedia).values(mediaIds.map((mediaId,sort)=>({contentId:id,mediaId,sort})));
      await tx.delete(relation).where(eq(relation.sourceId,id));
      const valid=relatedIds.filter(targetId=>targetId!==id);
      if(valid.length)await tx.insert(relation).values(valid.map(targetId=>({sourceId:id,targetId})));
      await tx.insert(activity).values({actorId:actor.id,action:current?'content.update':'content.create',resource:target+'/'+slug});
    });
  } catch {return message('invalid-record');}
  invalidate();
  redirect(`/admin/${target}/${id}?saved=1`);
}

export async function deleteContent(form:FormData) {
  const actor=await requireAdministrator(contentRoles);
  const kind=kindInput.parse(value(form,'kind'));
  if(kind==='settings' && actor.role!=='SUPER_ADMIN')return;
  const id=idInput.parse(value(form,'id'));
  await db().transaction(async tx=>{
    const [record]=await tx.delete(content).where(and(eq(content.id,id),eq(content.kind,kind))).returning({slug:content.slug});
    if(record) await tx.insert(activity).values({actorId:actor.id,action:'content.delete',resource:kind+'/'+record.slug});
  });
  invalidate();
  redirect('/admin/'+kind);
}

export async function updateInquiry(_previous:unknown,form:FormData) {
  const actor=await requireAdministrator(inquiryRoles);
  try {
    const id=idInput.parse(value(form,'id'));
    const status=z.enum(inquiryState.enumValues).parse(value(form,'status'));
    const note=limit(form,'note',5000);
    const assigneeId=limit(form,'assigneeId',80)||null;
    if(assigneeId) {
      const [candidate]=await db().select({role:user.role,active:user.active}).from(user).where(eq(user.id,assigneeId));
      if(!candidate?.active||!inquiryRoles.includes(candidate.role))return message('invalid-assignment');
    }
    await db().transaction(async tx=>{
      const [updated]=await tx.update(inquiry).set({status,assigneeId,read:value(form,'read')==='on',updatedAt:new Date()}).where(eq(inquiry.id,id)).returning({id:inquiry.id});
      if(!updated)throw new Error('Inquiry missing');
      if(note) await tx.insert(inquiryNote).values({inquiryId:id,authorId:actor.id,body:note});
      await tx.insert(activity).values({actorId:actor.id,action:'inquiry.update',resource:id});
    });
  } catch {return message('invalid-inquiry');}
  revalidatePath('/admin','layout');
  return message('saved');
}

export async function deleteInquiry(form:FormData) {
  const actor=await requireAdministrator(inquiryRoles);
  const id=idInput.parse(value(form,'id'));
  await db().transaction(async tx=>{
    await tx.delete(inquiry).where(eq(inquiry.id,id));
    await tx.insert(activity).values({actorId:actor.id,action:'inquiry.delete',resource:id});
  });
  revalidatePath('/admin','layout');
  redirect('/admin/messages');
}

export async function changePassword(_previous:unknown,form:FormData) {
  const admin=await requireAdministrator(undefined,true);
  const currentPassword=String(form.get('currentPassword') ?? '');
  const newPassword=String(form.get('newPassword') ?? '');
  if(newPassword.length<12||newPassword.length>128||newPassword===currentPassword||newPassword!==form.get('confirmation'))return message('invalid-password');
  try {
    await getAuth().api.changePassword({headers:await headers(),body:{currentPassword,newPassword,revokeOtherSessions:true}});
    await db().update(user).set({mustChangePassword:false,updatedAt:new Date()}).where(eq(user.id,admin.id));
  }catch{return message('invalid-password');}
  redirect('/admin');
}

export async function addAdministrator(_previous:unknown,form:FormData) {
  const actor=await requireAdministrator(['SUPER_ADMIN']);
  try {
    const name=z.string().min(2).max(130).parse(value(form,'name'));
    const email=z.email().parse(value(form,'email'));
    const assignedRole=z.enum(role.enumValues).parse(value(form,'role'));
    const password=z.string().min(12).max(128).parse(form.get('password'));
    const id=await createUser({name,email,role:assignedRole,password});
    await db().insert(activity).values({actorId:actor.id,action:'user.create',resource:id});
  }catch{return message('invalid-user');}
  revalidatePath('/admin/users');
  return message('saved');
}

export async function updateAdministrator(form:FormData) {
  const actor=await requireAdministrator(['SUPER_ADMIN']);
  const id=z.string().max(100).parse(value(form,'id'));
  if(id===actor.id) return;
  const active=value(form,'active')==='on';
  const assignedRole=z.enum(role.enumValues).parse(value(form,'role'));
  await db().transaction(async tx=>{
    await tx.update(user).set({role:assignedRole,active,updatedAt:new Date()}).where(eq(user.id,id));
    if(!active)await tx.delete(session).where(eq(session.userId,id));
    await tx.insert(activity).values({actorId:actor.id,action:'user.update',resource:id});
  });
  revalidatePath('/admin/users');
}
