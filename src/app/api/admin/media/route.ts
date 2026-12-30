import {randomUUID} from 'node:crypto';
import {and,eq,sql} from 'drizzle-orm';
import {z} from 'zod';
import {administrator,contentRoles} from '@/auth/access';
import {db} from '@/db';
import {activity,contentMedia,media,mediaTranslation} from '@/db/schema';
import {locales} from '@/i18n/routing';
import {allowedImage,cropObject,deleteObject,finalizeObject,mediaPrefix,presign,storeCroppedObject,temporaryKey,type ImageType} from '@/storage/r2';
import {maxCropSide,type CropRegion,type CroppedImage} from '@/storage/crop';

const folders=z.enum(['projects','services','partners','team','homepage','general']);
const cropRegion=z.object({
  left:z.number().int().min(0),
  top:z.number().int().min(0),
  width:z.number().int().min(1).max(maxCropSide),
  height:z.number().int().min(1).max(maxCropSide),
});

const input=z.discriminatedUnion('action',[
  z.object({action:z.literal('prepare'),filename:z.string().trim().min(1).max(240),mime:z.string(),size:z.number().int(),folder:folders,alt:z.object({en:z.string().max(300),ka:z.string().max(300),ru:z.string().max(300)})}),
  z.object({action:z.literal('finalize'),id:z.uuid()}),z.object({action:z.literal('delete'),id:z.uuid()}),
  z.object({action:z.literal('alt'),id:z.uuid(),alt:z.object({en:z.string().max(300),ka:z.string().max(300),ru:z.string().max(300)})}),
  z.object({action:z.literal('crop'),id:z.uuid(),region:cropRegion}),
]);
const response=(status:number,body:unknown)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});

async function createCrop(sourceId:string,region:CropRegion,actorId:string) {
  const [source]=await db().select().from(media).where(and(eq(media.id,sourceId),eq(media.status,'ready')));
  if (!source) return response(404,{error:'Image missing'});
  if (region.left+region.width>(source.width ?? 0) || region.top+region.height>(source.height ?? 0)) {
    return response(422,{error:'Crop must fit inside the source image'});
  }
  const data=await cropObject(source.objectKey,region);
  if (!data) return response(422,{error:'Crop must fit inside the source image and meet the upload size limit'});

  const id=randomUUID();
  const folder=folders.safeParse(source.objectKey.split('/')[1]);
  const objectKey=`${mediaPrefix()}/${folder.success?folder.data:'general'}/${id}.webp`;
  const title=source.filename.replace(/\.[^.]+$/,'').slice(0,230)+'-crop.webp';
  const {width,height}=region;
  await db().transaction(async tx=>{
    const copy=await tx.select({locale:mediaTranslation.locale,alt:mediaTranslation.alt})
      .from(mediaTranslation).where(eq(mediaTranslation.mediaId,sourceId));
    await tx.insert(media).values({id,objectKey,filename:title,mime:'image/webp',size:data.byteLength,width,height});
    if (copy.length) await tx.insert(mediaTranslation).values(copy.map(item=>({...item,mediaId:id})));
  });
  const saved=await db().transaction(async tx=>{
    const target=and(eq(media.id,id),eq(media.status,'pending'));
    const [pending]=await tx.select({id:media.id}).from(media).where(target).for('update');
    if (!pending) return false;
    await storeCroppedObject(objectKey,data);
    await tx.update(media).set({status:'ready'}).where(target);
    await tx.insert(activity).values({actorId,action:'media.crop',resource:id});
    return true;
  });
  if (!saved) return response(409,{error:'The cropped image is no longer available'});
  return response(201,{id,title,width,height} satisfies CroppedImage);
}

export async function POST(request:Request) {
  if (request.headers.get('origin')!==new URL(request.url).origin) return response(403,{error:'Forbidden'});
  const admin=await administrator(request.headers);
  if (!admin || admin.mustChangePassword || !contentRoles.includes(admin.role)) return response(403,{error:'Forbidden'});
  const body=await request.text();
  if(body.length>5000) return response(400,{error:'Invalid operation'});
  let raw:unknown;
  try {raw=JSON.parse(body);}catch{return response(400,{error:'Invalid operation'});}
  const parsed=input.safeParse(raw);
  if(!parsed.success)return response(400,{error:'Invalid operation'});
  const operation=parsed.data;
  try {
    if (operation.action==='crop') return await createCrop(operation.id,operation.region,admin.id);
    if(operation.action==='prepare') {
      if(!allowedImage(operation.filename,operation.mime,operation.size)) return response(422,{error:'Unsupported image type or size'});
      const id=randomUUID();
      const objectKey=`${mediaPrefix()}/${operation.folder}/${id}.${operation.filename.split('.').at(-1)?.toLowerCase()}`;
      const url=await presign(objectKey,operation.mime,operation.size);
      await db().transaction(async tx=>{
        await tx.insert(media).values({id,objectKey,filename:operation.filename,mime:operation.mime,size:operation.size});
        await tx.insert(mediaTranslation).values(locales.map(locale=>({mediaId:id,locale,alt:operation.alt[locale]})));
      });
      return response(201,{id,url});
    }
    if(operation.action==='alt') {
      await db().transaction(async tx=>{
        for(const locale of locales) await tx.insert(mediaTranslation).values({mediaId:operation.id,locale,alt:operation.alt[locale]})
          .onConflictDoUpdate({target:[mediaTranslation.mediaId,mediaTranslation.locale],set:{alt:operation.alt[locale]}});
      });
      return response(200,{id:operation.id});
    }
    if(operation.action==='finalize') {
      const [finalized]=await db().transaction(async tx=>{
        const [file]=await tx.select().from(media).where(eq(media.id,operation.id)).for('update');
        if(!file||file.status==='deleting') return [];
        if(file.status==='ready') return [file];
        const {data,width,height}=await finalizeObject(file.objectKey,file.mime as ImageType,file.size);
        await tx.insert(activity).values({actorId:admin.id,action:'media.upload',resource:file.id});
        return tx.update(media).set({status:'ready',size:data.byteLength,width,height}).where(eq(media.id,file.id)).returning();
      });
      if(!finalized) return response(404,{error:'Image missing'});
      await deleteObject(temporaryKey(finalized.objectKey)).catch(()=>console.error('R2 temporary object cleanup pending'));
      return response(200,{id:finalized.id});
    }
    const file=await db().transaction(async tx=>{
      const [record]=await tx.select().from(media).where(eq(media.id,operation.id)).for('update');
      if(!record) return null;
      const [attached]=await tx.select({count:sql<number>`count(*)::int`}).from(contentMedia).where(eq(contentMedia.mediaId,record.id));
      if(attached.count) return false;
      await tx.update(media).set({status:'deleting'}).where(eq(media.id,record.id));
      return record;
    });
    if(file===false) return response(409,{error:'This image is used by content'});
    if(file) {
      await deleteObject(file.objectKey);
      await deleteObject(temporaryKey(file.objectKey));
      await db().transaction(async tx=>{
        await tx.delete(media).where(and(eq(media.id,file.id),eq(media.status,'deleting')));
        await tx.insert(activity).values({actorId:admin.id,action:'media.delete',resource:file.id});
      });
    }
    return response(200,{id:operation.id});
  } catch {
    return response(operation.action==='finalize'?422:503,{error:operation.action==='finalize'?'The image could not be verified':'Media operation failed'});
  }
}
