'use client';

import Image from 'next/image';
import {useEffect,useRef,useState,type PointerEvent} from 'react';
import {Button} from '@/components/ui/button';
import {maxCropSide,type CroppedImage,type CropRegion} from '@/storage/crop';
import type {AdminLocale} from './labels';

type Source={id:string;title:string;width:number;height:number};
const clamp=(value:number,min:number,max:number)=>Math.max(min,Math.min(max,value));
const ratios=[['1:1',1],['4:3',4/3],['16:9',16/9],['3:4',3/4]] as const;

function centeredCrop(source:Source,ratio?:number):CropRegion {
  const maxWidth=Math.min(source.width,maxCropSide);
  const maxHeight=Math.min(source.height,maxCropSide);
  const width=ratio?Math.max(1,Math.round(Math.min(maxWidth,maxHeight*ratio))):maxWidth;
  const height=ratio?Math.max(1,Math.round(Math.min(maxHeight,maxWidth/ratio))):maxHeight;
  return {left:Math.floor((source.width-width)/2),top:Math.floor((source.height-height)/2),width,height};
}

export function CropDialog({source,locale,onCancel,onApply}:{
  source:Source;locale:AdminLocale;onCancel:()=>void;onApply:(image:CroppedImage)=>void;
}) {
  const dialog=useRef<HTMLDialogElement>(null);
  const gesture=useRef<{x:number;y:number;initial:CropRegion;resize:boolean}|null>(null);
  const title=useRef<HTMLHeadingElement>(null);
  const [region,setRegion]=useState(()=>centeredCrop(source));
  const [busy,setBusy]=useState(false);
  const [loaded,setLoaded]=useState(false);
  const [error,setError]=useState('');
  const t=(en:string,ka:string)=>locale==='ka'?ka:en;
  const fields=[
    {key:'left',label:t('Left','მარცხნივ'),min:0,max:source.width-region.width},
    {key:'top',label:t('Top','ზემოთ'),min:0,max:source.height-region.height},
    {key:'width',label:t('Width','სიგანე'),min:1,max:Math.min(maxCropSide,source.width-region.left)},
    {key:'height',label:t('Height','სიმაღლე'),min:1,max:Math.min(maxCropSide,source.height-region.top)},
  ] as const;

  useEffect(()=>{
    if (dialog.current && !dialog.current.open) {
      dialog.current.showModal();
      title.current?.focus();
    }
  },[]);

  function start(event:PointerEvent<HTMLDivElement>) {
    if (!loaded || busy || event.button!==0 || !event.isPrimary || !(event.target instanceof HTMLElement)) return;
    if (!event.target.closest('.crop-selection')) return;
    gesture.current={x:event.clientX,y:event.clientY,initial:region,resize:event.target.hasAttribute('data-resize')};
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function move(event:PointerEvent<HTMLDivElement>) {
    const active=gesture.current;
    if (!active || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const bounds=event.currentTarget.getBoundingClientRect();
    const dx=Math.round((event.clientX-active.x)*source.width/bounds.width);
    const dy=Math.round((event.clientY-active.y)*source.height/bounds.height);
    const initial=active.initial;
    setRegion(active.resize?{
      ...initial,
      width:clamp(initial.width+dx,1,Math.min(maxCropSide,source.width-initial.left)),
      height:clamp(initial.height+dy,1,Math.min(maxCropSide,source.height-initial.top)),
    }:{
      ...initial,
      left:clamp(initial.left+dx,0,source.width-initial.width),
      top:clamp(initial.top+dy,0,source.height-initial.height),
    });
  }
  async function apply() {
    setBusy(true);
    setError('');
    try {
      const result=await fetch('/api/admin/media',{
        method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({action:'crop',id:source.id,region}),
      });
      if (!result.ok) {
        setError(result.status===422?t('Choose a crop within the image and try again.','მონიშნეთ სურათის შიგნით მდებარე არე და ხელახლა სცადეთ.'):
          t('The crop could not be saved. Try again.','მოჭრილი ასლი ვერ შეინახა. ხელახლა სცადეთ.'));
        return;
      }
      const image:CroppedImage=await result.json();
      onApply(image);
    } catch {
      setError(t('The crop could not be saved. Try again.','მოჭრილი ასლი ვერ შეინახა. ხელახლა სცადეთ.'));
    } finally {
      setBusy(false);
    }
  }

  const changed=region.width!==source.width || region.height!==source.height;
  const ratio=source.width/source.height;
  return <dialog ref={dialog} className="crop-dialog" aria-labelledby="crop-title" onCancel={event=>{
    event.preventDefault();
    if (!busy) onCancel();
  }}>
    <div className="crop-heading">
      <h2 id="crop-title" ref={title} tabIndex={-1}>{t('Crop image','სურათის მოჭრა')}</h2>
      <p>{source.title}</p>
    </div>
    <div className="crop-stage" data-testid="crop-stage"
      style={{width:`min(100%, ${Math.round(360*ratio)}px)`,aspectRatio:`${source.width} / ${source.height}`}}
      onPointerDown={start} onPointerMove={move} onLostPointerCapture={()=>{gesture.current=null;}}>
      <Image src={'/api/media/'+source.id} alt="" fill unoptimized sizes="(max-width: 650px) 95vw, 650px"
        draggable={false} onLoad={()=>setLoaded(true)}
        onError={()=>{setLoaded(false);setError(t('The source image could not be loaded.','საწყისი სურათი ვერ ჩაიტვირთა.'));}}/>
      {loaded&&<div className="crop-selection" aria-hidden="true" style={{
        left:`${region.left/source.width*100}%`,top:`${region.top/source.height*100}%`,
        width:`${region.width/source.width*100}%`,height:`${region.height/source.height*100}%`,
      }}><span data-resize="" className="crop-handle"/></div>}
    </div>
    <div className="crop-presets" role="group" aria-label={t('Aspect ratio presets','გვერდების თანაფარდობები')}>
      {ratios.map(([name,ratio])=><Button key={name} type="button" variant="outline" disabled={busy} onClick={()=>setRegion(centeredCrop(source,ratio))}>{name}</Button>)}
      <Button type="button" variant="quiet" disabled={busy} onClick={()=>setRegion(centeredCrop(source))}>{t('Reset','საწყისი ზომა')}</Button>
    </div>
    <fieldset className="crop-fields" disabled={busy}>
      <legend>{t('Crop area in pixels','მოსაჭრელი არე პიქსელებში')}</legend>
      {fields.map(({key,label,min,max})=><label key={key}>{label}<input type="number" inputMode="numeric" min={min} max={max}
        value={region[key]} onChange={event=>{
          const value=event.currentTarget.valueAsNumber;
          if (Number.isFinite(value)) setRegion(previous=>({...previous,[key]:clamp(Math.round(value),min,max)}));
        }}/></label>)}
    </fieldset>
    <p className="crop-note">{t('The crop is saved as a new image. Save the record to update its gallery.','მოჭრილი ასლი ახალ სურათად შეინახება. გალერეის განახლებისთვის შეინახეთ ჩანაწერი.')}</p>
    {error&&<p role="alert" className="form-error">{error}</p>}
    <div className="crop-actions">
      <Button type="button" variant="outline" disabled={busy} onClick={onCancel}>{t('Cancel','გაუქმება')}</Button>
      <Button type="button" disabled={busy||!loaded||!changed} onClick={apply}>{busy?t('Saving crop…','ასლი ინახება…'):t('Apply crop','ასლის შენახვა')}</Button>
    </div>
  </dialog>;
}
