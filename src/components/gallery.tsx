'use client';

import {useRef,useState} from 'react';
import Image from 'next/image';
import {ChevronLeft, ChevronRight, Maximize2,X} from 'lucide-react';
import type {LocalImage} from '@/content/queries';

export function Gallery({items,label,previous,next}: {items:LocalImage[];label:string;previous:string;next:string}) {
  const dialog=useRef<HTMLDialogElement>(null);
  const trigger=useRef<HTMLButtonElement | null>(null);
  const [index,select]=useState(0);
  const move=(direction:number)=>select(current=>(current+direction+items.length)%items.length);
  if (!items.length) return null;
  const current=items[index];
  return <section className="gallery" aria-label={label}>
    {items.map((item,i)=><button type="button" key={item.id} onClick={event=>{trigger.current=event.currentTarget;select(i);dialog.current?.showModal();}} aria-label={`${label} ${i+1}`}>
      <Image src={item.src} alt={item.alt} width={item.width} height={item.height} unoptimized/><Maximize2 size={17}/>
    </button>)}
    <dialog className="gallery-dialog" ref={dialog} aria-label={label} onClose={()=>trigger.current?.focus()} onKeyDown={event=>{
      if(event.key==='ArrowRight')move(1);
      if(event.key==='ArrowLeft')move(-1);
    }}>
      <button type="button" className="gallery-close" aria-label={label} onClick={()=>dialog.current?.close()}><X/></button>
      <div className="gallery-open"><Image src={current.src} alt={current.alt} width={current.width} height={current.height} unoptimized/></div>
      {items.length>1 && <div className="gallery-controls"><button type="button" onClick={()=>move(-1)} aria-label={previous}><ChevronLeft/></button><span>{index+1} / {items.length}</span><button type="button" onClick={()=>move(1)} aria-label={next}><ChevronRight/></button></div>}
    </dialog>
  </section>;
}
