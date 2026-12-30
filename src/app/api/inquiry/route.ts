import {createHmac} from 'node:crypto';
import {eq, sql} from 'drizzle-orm';
import {db} from '@/db';
import {inquiry, rateLimit} from '@/db/schema';
import {inquiryInput} from '@/content/inquiry';

const reply=(status:number,code:string)=>Response.json({code},{status,headers:{'Cache-Control':'no-store'}});
export async function POST(request:Request) {
  const origin=request.headers.get('origin');
  if (origin!==new URL(request.url).origin || !request.headers.get('content-type')?.startsWith('application/json')) return reply(403,'invalid');
  const raw=await request.text();
  if (raw.length>12500) return reply(413,'invalid');
  let payload:unknown;
  try {payload=JSON.parse(raw);} catch {return reply(400,'invalid');}
  const parsed=inquiryInput.safeParse(payload);
  if (!parsed.success || parsed.data.website || !parsed.data.source.startsWith('/'+parsed.data.locale+'/')) return reply(422,'invalid');
  const {name,company,email,phone,service,projectType,message,locale,source}=parsed.data;
  try {
    const secret=process.env.BETTER_AUTH_SECRET;
    if (!secret) return reply(503,'unavailable');
    const fingerprint=(value:string)=>createHmac('sha256',secret).update(value).digest('hex');
    const dedupe=fingerprint(JSON.stringify([email,name,service,message]));
    const address=process.env.VERCEL ? request.headers.get('x-vercel-forwarded-for')?.split(',')[0]?.trim() : 'local';
    const bucket=fingerprint('inquiry:'+(address || email));
    return await db().transaction(async tx=>{
      const [meter]=await tx.insert(rateLimit).values({key:bucket,expiresAt:new Date(Date.now()+15*60*1000)})
        .onConflictDoUpdate({target:rateLimit.key,set:{
          count:sql`case when ${rateLimit.expiresAt} <= now() then 1 else ${rateLimit.count}+1 end`,
          expiresAt:sql`case when ${rateLimit.expiresAt} <= now() then excluded.expires_at else ${rateLimit.expiresAt} end`,
        }}).returning({count:rateLimit.count});
      if (meter.count>8) return reply(429,'limited');
      await tx.insert(inquiry).values({name,company,email,phone,service,projectType,message,locale,source,dedupe})
        .onConflictDoNothing({target:inquiry.dedupe});
      const [saved]=await tx.select({id:inquiry.id}).from(inquiry).where(eq(inquiry.dedupe,dedupe)).limit(1);
      return saved ? reply(201,'accepted') : reply(503,'unavailable');
    });
  } catch {
    console.error('Inquiry persistence failed');
    return reply(503,'unavailable');
  }
}
