import {headers} from 'next/headers';
import {redirect} from 'next/navigation';
import {eq} from 'drizzle-orm';
import {getAuth} from './config';
import {db} from '@/db';
import {role,user} from '@/db/schema';

export type Role=typeof role.enumValues[number];
export const contentRoles:Role[]=['SUPER_ADMIN','EDITOR'];
export const inquiryRoles:Role[]=['SUPER_ADMIN','MANAGER'];

export async function administrator(requestHeaders?:Headers) {
  if (!process.env.DATABASE_URL || !process.env.BETTER_AUTH_SECRET) return null;
  const session=await getAuth().api.getSession({headers:requestHeaders ?? await headers()});
  if (!session) return null;
  const [record]=await db().select().from(user).where(eq(user.id,session.user.id)).limit(1);
  return record?.active?record:null;
}

export async function requireAdministrator(roles?:Role[], allowTemporary=false) {
  const admin=await administrator();
  if (!admin) redirect('/admin/login');
  if (admin.mustChangePassword&&!allowTemporary) redirect('/admin/password');
  if (roles && !roles.includes(admin.role)) redirect('/admin');
  return admin;
}
