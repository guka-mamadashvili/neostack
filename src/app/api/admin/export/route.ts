import {desc} from 'drizzle-orm';
import {administrator,inquiryRoles} from '@/auth/access';
import {csvCell} from '@/admin/format';
import {db} from '@/db';
import {inquiry} from '@/db/schema';

export async function GET(request:Request) {
  const actor=await administrator(request.headers);
  if(!actor||actor.mustChangePassword||!inquiryRoles.includes(actor.role))return new Response(null,{status:403});
  const rows=await db().select().from(inquiry).orderBy(desc(inquiry.createdAt)).limit(10000);
  const headers=['Name','Company','Email','Phone','Service','Project type','Message','Status','Language','Source','Created at (UTC)'];
  const records=rows.map(item=>[item.name,item.company,item.email,item.phone,item.service,item.projectType,item.message,item.status,item.locale,item.source,item.createdAt.toISOString()]);
  const csv=[headers,...records].map(row=>row.map(csvCell).join(',')).join('\r\n');
  return new Response('\uFEFF'+csv,{headers:{'Content-Type':'text/csv; charset=utf-8','Content-Disposition':'attachment; filename="neostack-inquiries.csv"','Cache-Control':'no-store'}});
}
