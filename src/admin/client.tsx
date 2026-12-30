'use client';

import {useActionState,useEffect,useState,useSyncExternalStore} from 'react';
import {useRouter} from 'next/navigation';
import {useTheme} from 'next-themes';
import {LogOut,Monitor,Moon, Sun} from 'lucide-react';
import {Button} from '@/components/ui/button';
import type {AdminLabels, AdminLocale} from './labels';
import {addAdministrator,changePassword,setAdminLocale,updateInquiry} from './actions';

const statusText={
  en:{saved:'Changes saved.','invalid-password':'Check your current password and use a new password of at least 12 characters.','invalid-inquiry':'The inquiry could not be updated.','invalid-assignment':'Choose an active administrator.','invalid-user':'Check the supplied account details.','invalid-record':'Check the fields and verify that the slug is unique.','invalid-url':'Enter a supported URL.','title-required':'Add a title in at least one language.','translations-required':'Add a title and summary in all three languages before publishing.',forbidden:'You do not have access to this action.'},
  ka:{saved:'ცვლილებები შენახულია.','invalid-password':'შეამოწმეთ მიმდინარე პაროლი და შეიყვანეთ ახალი, მინიმუმ 12 სიმბოლოთი.','invalid-inquiry':'შეტყობინება ვერ განახლდა.','invalid-assignment':'აირჩიეთ აქტიური ადმინისტრატორი.','invalid-user':'შეამოწმეთ მომხმარებლის მონაცემები.','invalid-record':'შეამოწმეთ ველები და მისამართის უნიკალურობა.','invalid-url':'შეიყვანეთ მხარდაჭერილი ბმული.','title-required':'დაამატეთ სათაური ერთ ენაზე მაინც.','translations-required':'გამოქვეყნებამდე სამივე ენაზე შეავსეთ სათაური და შეჯამება.',forbidden:'მოქმედებისთვის საჭირო წვდომა არ გაქვთ.'},
};
export function ActionStatus({status,locale}: {status?:string;locale:AdminLocale}) {
  if(!status)return null;
  const text=statusText[locale][status as keyof typeof statusText.en];
  return <p role={status==='saved'?'status':'alert'} className={status==='saved'?'form-success':'form-error'}>{text || status}</p>;
}

export function Confirm({action,children,values,locale='en'}:{action:(data:FormData)=>void|Promise<void>;children:React.ReactNode;values:Record<string,string>;locale?:AdminLocale}) {
  return <form action={action} onSubmit={event=>{if(!window.confirm(locale==='ka'?'ნამდვილად გსურთ წაშლა?':'Permanently delete this record?'))event.preventDefault();}}>
    {Object.entries(values).map(([name,value])=><input key={name} name={name} type="hidden" value={value}/>)}<Button variant="outline" type="submit">{children}</Button>
  </form>;
}

const subscribe=()=>()=>{};
export function AdminControls({labels,locale,signedIn=true}: {labels:AdminLabels;locale:AdminLocale;signedIn?:boolean}) {
  const {theme,setTheme}=useTheme();
  const mounted=useSyncExternalStore(subscribe,()=>true,()=>false);
  const router=useRouter();
  const icons=[{name:'dark',Icon:Moon},{name:'light',Icon:Sun},{name:'system',Icon:Monitor}] as const;
  return <div className="admin-controls">
    <form action={setAdminLocale}><Button variant="quiet" name="locale" value={locale==='en'?'ka':'en'} type="submit">{locale==='en'?'ქართული':'English'}</Button></form>
    <details className="control"><summary aria-label={locale==='ka'?'თემა':'Theme'}><Sun size={17}/></summary><div className="control-menu">
      {icons.map(({name,Icon},i)=><button type="button" key={name} onClick={event=>{setTheme(name);event.currentTarget.closest('details')!.open=false;}}><Icon size={14}/> {(locale==='en'?['Dark','Light','System']:['მუქი','ღია','სისტემური'])[i]}{mounted&&theme===name?' ✓':''}</button>)}
    </div></details>
    {signedIn&&<Button variant="quiet" type="button" onClick={async()=>{const result=await fetch('/api/auth/sign-out',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});if(result.ok){router.push('/admin/login'); router.refresh();}}}><LogOut size={16}/><span>{labels.logout}</span></Button>}
  </div>;
}

export function LoginForm({labels}: {labels:AdminLabels}) {
  const router=useRouter();
  const [state,setState]=useState<'idle'|'pending'|'error'>('idle');
  return <form className="admin-form" onSubmit={async event=>{
    event.preventDefault();setState('pending');
    const data=new FormData(event.currentTarget);
    try {
      const res=await fetch('/api/auth/sign-in/email',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:data.get('email'),password:data.get('password'),rememberMe:false})});
      if(res.ok){router.replace('/admin');router.refresh();}
      else setState('error');
    }catch{setState('error');}
  }}>
    <label>{labels.email}<input required name="email" type="email" autoComplete="username"/></label>
    <label>{labels.password}<input required name="password" type="password" autoComplete="current-password"/></label>
    {state==='error'&&<p role="alert" className="form-error">{labels.loginError}</p>}
    <Button type="submit" disabled={state==='pending'}>{labels.submit}</Button>
  </form>;
}

export function PasswordForm({labels,locale}: {labels:AdminLabels;locale:AdminLocale}) {
  const [state,action,pending]=useActionState(changePassword,null);
  return <form action={action} className="admin-form">
    <label>{locale==='ka'?'მიმდინარე პაროლი':'Current password'}<input name="currentPassword" type="password" autoComplete="current-password" required/></label>
    <label>{locale==='ka'?'ახალი პაროლი':'New password'}<input name="newPassword" type="password" autoComplete="new-password" minLength={12} required/></label>
    <label>{locale==='ka'?'დაადასტურეთ პაროლი':'Confirm password'}<input name="confirmation" type="password" autoComplete="new-password" minLength={12} required/></label>
    <ActionStatus status={state?.status} locale={locale}/><Button type="submit" disabled={pending}>{labels.save}</Button>
  </form>;
}

export function NewAdministrator({labels,locale}: {labels:AdminLabels;locale:AdminLocale}) {
  const [state,action,pending]=useActionState(addAdministrator,null);
  return <form action={action} className="admin-form">
    <div className="field-grid"><label>{labels.name}<input name="name" required/></label><label>{labels.email}<input name="email" type="email" required/></label>
    <label>{labels.password}<input name="password" type="password" minLength={12} autoComplete="new-password" required/></label>
    <label>{labels.role}<select name="role"><option>EDITOR</option><option>MANAGER</option><option>SUPER_ADMIN</option></select></label></div>
    <ActionStatus status={state?.status} locale={locale}/><Button type="submit" disabled={pending}>{labels.new}</Button>
  </form>;
}

export function InquiryEditor({id,read,status,assigneeId,users,labels,locale}: {id:string;read:boolean;status:string;assigneeId:string|null;users:{id:string;name:string}[];labels:AdminLabels;locale:AdminLocale}) {
  const [state,action,pending]=useActionState(updateInquiry,null);
  const values=['new','in_progress','contacted','completed','archived','spam'];
  const titles=locale==='ka'?['ახალი','მიმდინარე','დაკავშირებული','დასრულებული','არქივში','სპამი']:['New','In progress','Contacted','Completed','Archived','Spam'];
  return <form action={action} className="admin-form">
    <input type="hidden" name="id" value={id}/>
    <div className="field-grid"><div><label htmlFor="inquiry-status">{locale==='ka'?'სტატუსი':'Status'}</label><select id="inquiry-status" defaultValue={status} name="status">{values.map((value,i)=><option key={value} value={value}>{titles[i]}</option>)}</select></div>
    <div><label htmlFor="inquiry-assignee">{locale==='ka'?'პასუხისმგებელი':'Assignee'}</label><select id="inquiry-assignee" defaultValue={assigneeId??''} name="assigneeId"><option value="">—</option>{users.map(user=><option key={user.id} value={user.id}>{user.name}</option>)}</select></div></div>
    <label className="check-label"><input type="checkbox" name="read" defaultChecked={read}/>{locale==='ka'?'წაკითხული':'Read'}</label>
    <label>{locale==='ka'?'შიდა შენიშვნა':'Internal note'}<textarea name="note" rows={4} maxLength={5000}/></label>
    <ActionStatus status={state?.status} locale={locale}/><Button type="submit" disabled={pending}>{labels.save}</Button>
  </form>;
}

export function RefreshInbox() {
  const router=useRouter();
  useEffect(()=>{
    const interval=window.setInterval(()=>{if(document.visibilityState==='visible')router.refresh();},45000);
    return ()=>window.clearInterval(interval);
  },[router]);
  return null;
}
