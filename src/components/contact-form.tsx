'use client';

import {useState} from 'react';
import {useForm} from 'react-hook-form';
import {ArrowUpRight} from 'lucide-react';
import Link from 'next/link';
import type {Locale} from '@/i18n/routing';
import type {messages} from '@/i18n/messages';

type Labels=typeof messages.en.contact;
type FormData={name:string;company:string;email:string;phone:string;service:string;projectType:string;message:string;privacy:boolean;website:string};
export function ContactForm({labels,locale,services}: {labels:Labels;locale:Locale;services:{slug:string;title:string}[]}) {
  const {register,handleSubmit,reset,formState:{errors,isSubmitting}}=useForm<FormData>();
  const [status,setStatus]=useState<'accepted'|'invalid'|'limited'|'unavailable'>();
  const send=handleSubmit(async values=>{
    setStatus(undefined);
    try {
      const result=await fetch('/api/inquiry',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...values,locale,source:`/${locale}/contact`})});
      const {code}=await result.json();
      if (result.ok && code==='accepted') {setStatus('accepted'); reset();}
      else setStatus(code==='limited'||code==='invalid'?code:'unavailable');
    } catch {setStatus('unavailable');}
  });
  return <form className="inquiry-form" onSubmit={send} noValidate>
    <div className="field-grid">
      <label>{labels.name} *<input autoComplete="name" aria-invalid={Boolean(errors.name)} required maxLength={120} {...register('name',{required:true,minLength:2})}/></label>
      <label>{labels.company}<input autoComplete="organization" maxLength={120} {...register('company')}/></label>
      <label>{labels.email} *<input type="email" autoComplete="email" required aria-invalid={Boolean(errors.email)} maxLength={254} {...register('email',{required:true,pattern:/^[^\s@]+@[^\s@]+\.[^\s@]+$/})}/></label>
      <label>{labels.phone}<input type="tel" autoComplete="tel" maxLength={45} {...register('phone')}/></label>
      <label>{labels.service}<select {...register('service')}><option value="">{labels.select}</option>{services.map(service=><option key={service.slug} value={service.slug}>{service.title}</option>)}</select></label>
      <label>{labels.type}<input maxLength={120} {...register('projectType')}/></label>
    </div>
    <label>{labels.message} *<textarea required minLength={15} maxLength={5000} rows={6} aria-invalid={Boolean(errors.message)} {...register('message',{required:true,minLength:15})}/></label>
    <div className="honey" aria-hidden="true"><label>Website<input tabIndex={-1} autoComplete="off" {...register('website')}/></label></div>
    <div className="consent-row"><label><input type="checkbox" required {...register('privacy',{required:true})}/>{labels.privacy}</label><Link href={`/${locale}/privacy`}>{labels.consent}</Link></div>
    {(status || Object.keys(errors).length>0) && <div role={status==='accepted'?'status':'alert'} className={status==='accepted'?'form-success':'form-error'}>{status ? labels[status] : labels.invalid}</div>}
    <button type="submit" className="button button-red" disabled={isSubmitting}>{isSubmitting ? labels.sending : labels.send}<ArrowUpRight size={17}/></button>
  </form>;
}
