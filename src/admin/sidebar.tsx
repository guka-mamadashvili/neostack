'use client';

import Link from 'next/link';
import {usePathname} from 'next/navigation';
import {Activity,Box,Building2,ChevronDown,FileText,FolderOpen,House,Image,LayoutDashboard,Link2,Mail,Menu,Search,Settings,Users,Workflow} from 'lucide-react';
import type {AdminLabels} from './labels';

const icons={dashboard:LayoutDashboard,messages:Mail,projects:FolderOpen,services:Workflow,industries:Building2,partners:Link2,team:Users,media:Image,homepage:House,pages:FileText,navigation:Menu,seo:Search,users:Users,activity:Activity,settings:Settings,social:Link2,faqs:Box};
export type AdminSection=keyof typeof icons;
export function Sidebar({items,labels,unread}: {items:AdminSection[];labels:AdminLabels;unread:number}) {
  const path=usePathname();
  const current=path.split('/')[2] || 'dashboard';
  const links=items.map(key=>{
    const Icon=icons[key];
    return <Link key={key} href={key==='dashboard'?'/admin':'/admin/'+key} aria-current={current===key?'page':undefined} onClick={event=>{const details=event.currentTarget.closest('details');if(details)details.open=false;}}>
      <Icon size={17}/><span>{labels[key]}</span>{key==='messages'&&unread>0&&<small>{unread}</small>}</Link>;
  });
  return <aside className="admin-sidebar"><nav className="admin-nav">{links}</nav><details className="admin-mobile-nav"><summary>{labels[current as AdminSection] || labels.workspace}<ChevronDown size={17}/></summary><nav className="admin-nav">{links}</nav></details></aside>;
}
