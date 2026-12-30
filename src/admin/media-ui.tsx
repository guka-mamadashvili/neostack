'use client';

import {useState} from 'react';
import Image from 'next/image';
import {useRouter} from 'next/navigation';
import {Button} from '@/components/ui/button';
import type {AdminLocale,AdminLabels} from './labels';

type Media={id:string;filename:string;status:string;width:number|null;height:number|null;alt:{en:string;ka:string;ru:string};usage:number};
const emptyAlt={en:'',ka:'',ru:''};
async function operate(payload:unknown) {
  const response=await fetch('/api/admin/media',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
  const result=await response.json();
  if(!response.ok)throw new Error(result.error);
  return result;
}
function upload(url:string,file:File,progress:(percentage:number)=>void) {
  return new Promise<void>((resolve,reject)=>{
    const request=new XMLHttpRequest();
    request.open('PUT',url);
    request.setRequestHeader('Content-Type',file.type);
    request.upload.onprogress=event=>{if(event.lengthComputable)progress(Math.round(event.loaded/event.total*100));};
    request.onload=()=>request.status>=200&&request.status<300?resolve():reject(new Error('Storage rejected the upload'));
    request.onerror=()=>reject(new Error('Storage connection failed'));
    request.send(file);
  });
}
export function MediaLibrary({items,locale,labels}: {items:Media[];locale:AdminLocale;labels:AdminLabels}) {
  const router=useRouter();
  const [progress,report]=useState('');
  const [error,fail]=useState('');
  const [busy,setBusy]=useState(false);
  const phrase=(en:string,ka:string)=>locale==='ka'?ka:en;
  const uploadTitle=phrase('Upload images','სურათების ატვირთვა');
  return <>
    <form className="admin-form admin-pane" onSubmit={async event=>{
      event.preventDefault();
      const form=event.currentTarget;
      const data=new FormData(form);
      const files=data.getAll('files').filter((item):item is File=>item instanceof File&&item.size>0);
      if(!files.length)return;
      fail('');setBusy(true);
      for(let i=0;i<files.length;i++){
        const file=files[i];
        try{
          report(`${i+1}/${files.length} · ${file.name}`);
          const {id,url}=await operate({action:'prepare',filename:file.name,mime:file.type,size:file.size,folder:data.get('folder'),alt:emptyAlt});
          await upload(url,file,percentage=>report(`${i+1}/${files.length} · ${percentage}%`));
          await operate({action:'finalize',id});
        }catch(err){fail(err instanceof Error?err.message:phrase('Upload failed','ატვირთვა ვერ შესრულდა'));}
      }
      report('');setBusy(false);form.reset();router.refresh();
    }}>
      <h2>{uploadTitle}</h2>
      <div className="field-grid"><label>{labels.image}<input name="files" type="file" multiple accept=".jpg,.jpeg,.png,.webp,.avif" required/></label>
      <label>{phrase('Folder','საქაღალდე')}<select name="folder">{['general','projects','services','partners','team','homepage'].map(key=><option key={key}>{key}</option>)}</select></label></div>
      {progress&&<p role="status">{progress}</p>}{error&&<p role="alert" className="form-error">{error}</p>}
      <Button type="submit" disabled={busy}>{uploadTitle}</Button>
    </form>
    <div className="media-grid">{items.map(item=><article className="admin-pane media-card" key={item.id}>
      {item.status==='ready'&&<Image src={'/api/media/'+item.id} width={item.width??640} height={item.height??480} alt={item.alt[locale]} unoptimized/>}
      <strong>{item.filename}</strong><p>{item.status} · {item.usage} {phrase('references','მითითება')}</p>
      <form className="admin-form" onSubmit={async event=>{
        event.preventDefault();const data=new FormData(event.currentTarget);fail('');
        try{await operate({action:'alt',id:item.id,alt:{en:data.get('en'),ka:data.get('ka'),ru:data.get('ru')}});router.refresh();}catch(err){fail(String(err));}
      }}>
        {(['ka','en','ru'] as const).map(key=><label key={key}>{phrase('Alt text','ალტერნატიული ტექსტი')} · {key.toUpperCase()}<input name={key} defaultValue={item.alt[key]} maxLength={300}/></label>)}
        <div className="flex-field"><Button type="submit" variant="outline">{labels.save}</Button>
          <Button type="button" variant="quiet" disabled={item.usage>0} onClick={async()=>{
            if(!window.confirm(phrase('Delete this image?','წავშალოთ სურათი?')))return;
            fail('');try{await operate({action:'delete',id:item.id});router.refresh();}catch(err){fail(String(err));}
          }}>{labels.delete}</Button></div>
      </form>
    </article>)}</div>
  </>;
}
