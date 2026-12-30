import type {ReactNode} from 'react';
import Link from 'next/link';
import {count,eq} from 'drizzle-orm';
import {ArrowUpRight} from 'lucide-react';
import {contentRoles,inquiryRoles,requireAdministrator} from '@/auth/access';
import {adminLanguage} from '@/admin/locale';
import {AdminControls,RefreshInbox} from '@/admin/client';
import {Sidebar,type AdminSection} from '@/admin/sidebar';
import {Brand} from '@/components/brand';
import {db} from '@/db';
import {inquiry} from '@/db/schema';

export default async function Workspace({children}: {children:ReactNode}) {
  const actor=await requireAdministrator();
  const {locale,labels}=await adminLanguage();
  const canInbox=inquiryRoles.includes(actor.role);
  const canEdit=contentRoles.includes(actor.role);
  const [{total}]=canInbox?await db().select({total:count()}).from(inquiry).where(eq(inquiry.read,false)):[{total:0}];
  const sections:AdminSection[]=['dashboard'];
  if(canInbox)sections.push('messages');
  if(canEdit)sections.push('projects','services','industries','partners','team','media','homepage','pages','navigation','seo','social','faqs');
  if(actor.role==='SUPER_ADMIN')sections.push('users','activity','settings');
  return <div className="admin-shell">
    <header className="admin-top"><Link href="/admin"><Brand/></Link><div><Link className="admin-view-site" href="/" target="_blank">{labels.viewSite}<ArrowUpRight size={15}/></Link><AdminControls locale={locale} labels={labels}/></div></header>
    <Sidebar items={sections} labels={labels} unread={total}/>
    <main className="admin-main">{children}</main>
    {canInbox&&<RefreshInbox/>}
  </div>;
}
