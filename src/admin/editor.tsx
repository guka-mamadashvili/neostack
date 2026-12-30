'use client';

import {useActionState,useEffect,useRef,useState} from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {EditorContent,useEditor} from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import {ArrowDown,ArrowUp,Bold,Crop,Heading2,Italic,List,ListOrdered,Plus,X} from 'lucide-react';
import {Tabs,TabsContent,TabsList,TabsTrigger} from '@/components/ui/tabs';
import {Button} from '@/components/ui/button';
import {locales} from '@/i18n/routing';
import type {content, translation} from '@/db/schema';
import type {AdminLabels,AdminLocale} from './labels';
import {ActionStatus,Confirm} from './client';
import {deleteContent,saveContent} from './actions';
import {CropDialog} from './crop-dialog';
import type {CroppedImage} from '@/storage/crop';

type Copy=typeof translation.$inferSelect;
type Record=typeof content.$inferSelect;
type Option={id:string;title:string};
type MediaOption=Option&{width:number|null;height:number|null};
const textDocument=(text:string)=>({type:'doc',content:text?text.split(/\n\n+/).map(line=>({type:'paragraph',content:[{type:'text',text:line}]})):[{type:'paragraph'}]});
function editorContent(body:string) {
  try {if(body.startsWith('{'))return JSON.parse(body);}catch{}
  return textDocument(body);
}

function RichText({name,label,body}: {name:string;label:string;body:string}) {
  const [value,setValue]=useState(body);
  const editor=useEditor({
    extensions:[StarterKit.configure({link:false})],content:editorContent(body),immediatelyRender:false,
    editorProps:{attributes:{'aria-label':label,role:'textbox','aria-multiline':'true'}},
    onUpdate:({editor})=>setValue(JSON.stringify(editor.getJSON())),
  });
  const options=[
    {Icon:Bold,label:'Bold',press:()=>editor?.chain().focus().toggleBold().run()},
    {Icon:Italic,label:'Italic',press:()=>editor?.chain().focus().toggleItalic().run()},
    {Icon:Heading2,label:'Heading',press:()=>editor?.chain().focus().toggleHeading({level:2}).run()},
    {Icon:List,label:'Bullet list',press:()=>editor?.chain().focus().toggleBulletList().run()},
    {Icon:ListOrdered,label:'Numbered list',press:()=>editor?.chain().focus().toggleOrderedList().run()},
  ];
  return <div className="admin-rich">
    <span>{label}</span>
    <div className="editor-tools">{options.map(({Icon,label,press})=><button key={label} type="button" aria-label={label} onClick={press}><Icon size={16}/></button>)}</div>
    <EditorContent editor={editor}/>
    <input type="hidden" name={name} value={value}/>
  </div>;
}

export function ContentEditor({kind,entry,translations,media,selectedMedia,relations,selectedRelations,locale,labels,saved}:{
  kind:Record['kind'];entry?:Record;translations:Copy[];media:MediaOption[];selectedMedia:string[];relations:Option[];selectedRelations:string[];
  locale:AdminLocale;labels:AdminLabels;saved:boolean;
}) {
  const [state,action,pending]=useActionState(saveContent,null);
  const [slug,setSlug]=useState(entry?.slug ?? '');
  const [dirty,setDirty]=useState(false);
  const [gallery,setGallery]=useState(selectedMedia);
  const [related,setRelated]=useState(selectedRelations);
  const [dragged,setDragged]=useState<number>();
  const [picker,pick]=useState('');
  const [relatedPicker,pickRelated]=useState('');
  const [crops,setCrops]=useState<CroppedImage[]>([]);
  const [cropSource,selectCrop]=useState<CroppedImage>();
  const galleryHeading=useRef<HTMLHeadingElement>(null);
  const cropTrigger=useRef<HTMLButtonElement>(null);
  const phrase=(en:string,ka:string)=>locale==='ka'?ka:en;
  const mediaOptions=[...crops,...media.filter(item=>!crops.some(crop=>crop.id===item.id))];

  useEffect(()=>{
    if(!dirty)return;
    const warn=(event:BeforeUnloadEvent)=>{event.preventDefault();};
    window.addEventListener('beforeunload',warn);
    return ()=>window.removeEventListener('beforeunload',warn);
  },[dirty]);
  function order(from:number,to:number){
    if(to<0||to>=gallery.length||from===to)return;
    setGallery(items=>{const next=[...items];const [id]=next.splice(from,1);next.splice(to,0,id);return next;});
    setDirty(true);
  }
  const fields=[['location','Location','ადგილმდებარეობა'],['challenge','Challenge','გამოწვევა'],['solution','Engineering solution','საინჟინრო გადაწყვეტა'],['results','Results','შედეგები'],['features','Features and applications','მახასიათებლები და გამოყენება'],['technologies','Systems and technologies','სისტემები და ტექნოლოგიები']] as const;
  return <>
    <form action={action} onChange={()=>setDirty(true)} onSubmit={()=>setDirty(false)} className="admin-form editor-form">
      <input name="kind" type="hidden" value={kind}/><input name="id" type="hidden" value={entry?.id??''}/>
      <div className="admin-pane field-grid">
        <label>{phrase('URL slug','გვერდის მისამართი')}<input name="slug" value={slug} required pattern="[a-z0-9]+(?:-[a-z0-9]+)*" onChange={event=>setSlug(event.target.value)}/></label>
        <label>{phrase('Display order','ჩვენების რიგითობა')}<input name="sort" type="number" defaultValue={entry?.sort??0}/></label>
        <label>{phrase('Category','კატეგორია')}<input name="category" defaultValue={entry?.category??''}/></label>
        <label>{phrase(kind==='projects'?'Optional video URL':'Link','ბმული')}<input name="url" defaultValue={entry?.url??''}/></label>
        {kind==='projects'&&<><label>{phrase('Client','დამკვეთი')}<input name="client" defaultValue={entry?.client??''}/></label><label>{phrase('Completion year','დასრულების წელი')}<input name="year" type="number" defaultValue={entry?.year??''}/></label><label className="check-label"><input name="confidential" type="checkbox" defaultChecked={entry?.confidential}/>{phrase('Confidential client','კონფიდენციალური დამკვეთი')}</label></>}
        {(kind==='services'||kind==='industries')&&<label>{phrase('Diagram type','დიაგრამის ტიპი')}<select name="visual" defaultValue={entry?.visual??'engineering'}>{['engineering','network','security','automation','safety'].map(value=><option key={value}>{value}</option>)}</select></label>}
        {kind==='projects'&&entry?.visual==='demo'&&<input name="visual" type="hidden" value="demo"/>}
        <div className="form-options"><label className="check-label"><input name="published" type="checkbox" defaultChecked={entry?.published}/>{labels.publish}</label><label className="check-label"><input name="featured" type="checkbox" defaultChecked={entry?.featured}/>{labels.feature}</label></div>
      </div>
      <Tabs defaultValue={locale} className="admin-pane">
        <TabsList aria-label={phrase('Translations','თარგმანები')}>{locales.map(key=>{
          const current=translations.find(copy=>copy.locale===key);
          return <TabsTrigger key={key} value={key}>{({ka:'ქართული',en:'English',ru:'Русский'})[key]}{current?.title&&current.summary?' ✓':''}</TabsTrigger>;
        })}</TabsList>
        {locales.map(key=>{
          const current=translations.find(copy=>copy.locale===key);
          return <TabsContent forceMount value={key} key={key} className="translation-panel">
            <label>{labels.title}<input name={key+'-title'} maxLength={160} defaultValue={current?.title??''} onBlur={event=>{
              if(key==='en' && !slug)setSlug(event.target.value.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,''));
            }}/></label>
            <label>{labels.summary}<textarea name={key+'-summary'} maxLength={450} rows={2} defaultValue={current?.summary??''}/></label>
            <RichText name={key+'-body'} label={labels.body} body={current?.body??''}/>
            {(kind==='projects'||kind==='services')&&<details><summary>{phrase('Engineering details','საინჟინრო დეტალები')}</summary><div className="field-grid">{fields.map(([field,en,ka])=><label key={field}>{phrase(en,ka)}<textarea name={key+'-'+field} rows={2} defaultValue={current?.[field]??''}/></label>)}</div></details>}
            <details><summary>SEO</summary><div className="field-grid"><label>{phrase('SEO title','SEO სათაური')}<input name={key+'-seoTitle'} maxLength={150} defaultValue={current?.seoTitle??''}/></label><label>{phrase('SEO description','SEO აღწერა')}<textarea name={key+'-seoDescription'} maxLength={320} rows={2} defaultValue={current?.seoDescription??''}/></label></div></details>
          </TabsContent>;
        })}
      </Tabs>
      <div className="admin-pane">
        <h2 ref={galleryHeading} tabIndex={-1}>{phrase('Gallery','გალერეა')}</h2>
        <input type="hidden" name="mediaIds" value={gallery.join(',')}/>
        {gallery.map((id,index)=>{
          const item=mediaOptions.find(item=>item.id===id);
          return <div className="gallery-order" key={id} draggable onDragStart={()=>setDragged(index)} onDragOver={event=>event.preventDefault()} onDrop={event=>{event.preventDefault();if(dragged!==undefined)order(dragged,index);setDragged(undefined);}}>
            {item&&<Image className="gallery-thumbnail" src={'/api/media/'+id} alt="" width={44} height={36} unoptimized draggable={false}/>}
            <span>{index+1}. {item?.title ?? id}</span>
            {item?.width&&item.height&&<button type="button" aria-label={`${phrase('Crop image','სურათის მოჭრა')}: ${item.title}`} title={phrase('Crop image','სურათის მოჭრა')} onClick={event=>{
              cropTrigger.current=event.currentTarget;
              selectCrop({id,title:item.title,width:item.width!,height:item.height!});
            }}><Crop size={16}/></button>}
            <button type="button" aria-label={phrase('Move up','ზემოთ გადატანა')} onClick={()=>order(index,index-1)}><ArrowUp size={16}/></button>
            <button type="button" aria-label={phrase('Move down','ქვემოთ გადატანა')} onClick={()=>order(index,index+1)}><ArrowDown size={16}/></button>
            <button type="button" aria-label={labels.delete} onClick={()=>{setGallery(items=>items.filter(value=>value!==id));setDirty(true);}}><X size={16}/></button>
          </div>;
        })}
        <div className="flex-field"><select aria-label={labels.image} value={picker} onChange={event=>pick(event.target.value)}><option value="">{labels.image}</option>{mediaOptions.filter(option=>!gallery.includes(option.id)).map(option=><option key={option.id} value={option.id}>{option.title}</option>)}</select>
          <Button type="button" variant="outline" disabled={!picker} onClick={()=>{setGallery(items=>[...items,picker]);pick('');setDirty(true);}} aria-label={labels.image}><Plus size={17}/></Button>
          <Button asChild variant="outline"><Link href="/admin/media" target="_blank">{labels.media}</Link></Button></div>
      </div>
      <div className="admin-pane"><h2>{phrase('Related content','დაკავშირებული შინაარსი')}</h2>
        <input type="hidden" name="relatedIds" value={related.join(',')}/>
        {related.map(id=><div className="gallery-order" key={id}><span>{relations.find(item=>item.id===id)?.title ?? id}</span><button type="button" aria-label={labels.delete} onClick={()=>{setRelated(items=>items.filter(value=>value!==id));setDirty(true);}}><X size={16}/></button></div>)}
        <div className="flex-field"><select aria-label={phrase('Related content','დაკავშირებული შინაარსი')} value={relatedPicker} onChange={event=>pickRelated(event.target.value)}><option value="">{phrase('Choose a record','აირჩიეთ ჩანაწერი')}</option>{relations.filter(option=>!related.includes(option.id)).map(option=><option key={option.id} value={option.id}>{option.title}</option>)}</select>
          <Button type="button" variant="outline" disabled={!relatedPicker} onClick={()=>{setRelated(items=>[...items,relatedPicker]);pickRelated('');setDirty(true);}} aria-label={phrase('Add relationship','კავშირის დამატება')}><Plus size={17}/></Button></div>
      </div>
      <ActionStatus status={state?.status || (saved&&!dirty?'saved':undefined)} locale={locale}/><Button type="submit" disabled={pending}>{labels.save}</Button>
    </form>
    {cropSource&&<CropDialog key={cropSource.id} source={cropSource} locale={locale} onCancel={()=>{
      selectCrop(undefined);
      requestAnimationFrame(()=>cropTrigger.current?.focus());
    }} onApply={image=>{
      setCrops(items=>[image,...items]);
      setGallery(items=>items.map(id=>id===cropSource.id?image.id:id));
      setDirty(true);
      selectCrop(undefined);
      requestAnimationFrame(()=>galleryHeading.current?.focus());
    }}/>}
    {entry&&<div className="editor-bottom"><Button variant="outline" asChild><Link href={`/admin/${kind}/${entry.id}/preview`}>{phrase('Preview saved record','ჩანაწერის წინასწარი ნახვა')}</Link></Button><Confirm action={deleteContent} values={{kind,id:entry.id}} locale={locale}>{labels.delete}</Confirm></div>}
  </>;
}
