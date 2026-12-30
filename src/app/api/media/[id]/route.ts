import {GetObjectCommand} from '@aws-sdk/client-s3';
import {and,eq} from 'drizzle-orm';
import {z} from 'zod';
import {administrator,contentRoles} from '@/auth/access';
import {db} from '@/db';
import {content,contentMedia,media} from '@/db/schema';
import {storage} from '@/storage/r2';

export async function GET(request:Request,{params}: {params:Promise<{id:string}>}) {
  const {id}=await params;
  if (!z.uuid().safeParse(id).success || !process.env.DATABASE_URL) return new Response(null,{status:404});
  try {
    const [item]=await db().select().from(media).where(and(eq(media.id,id),eq(media.status,'ready')));
    if(!item) return new Response(null,{status:404});
    const [publicUse]=await db().select({id:content.id}).from(contentMedia)
      .innerJoin(content,and(eq(content.id,contentMedia.contentId),eq(content.published,true))).where(eq(contentMedia.mediaId,id)).limit(1);
    if(!publicUse) {
      const admin=await administrator(request.headers);
      if(!admin || admin.mustChangePassword || !contentRoles.includes(admin.role)) return new Response(null,{status:404});
    }
    const {client,bucket}=storage();
    const object=await client.send(new GetObjectCommand({Bucket:bucket,Key:item.objectKey}));
    if(!object.Body) return new Response(null,{status:404});
    return new Response(object.Body.transformToWebStream(),{headers:{
      'Content-Type':item.mime,'Cache-Control':publicUse?'public, max-age=60':'private, no-store',
      'X-Content-Type-Options':'nosniff',
    }});
  } catch {
    return new Response(null,{status:503});
  }
}
