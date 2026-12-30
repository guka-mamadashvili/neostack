import {z} from 'zod';

type Node={type:string;text?:string;content?:Node[];attrs?:Record<string,unknown>;marks?:{type:string}[]};
const node:z.ZodType<Node>=z.lazy(()=>z.object({
  type:z.string(),text:z.string().optional(),content:z.array(node).optional(),
  attrs:z.record(z.string(),z.unknown()).optional(),marks:z.array(z.object({type:z.string()})).optional(),
}));
const escape=(value:string)=>value.replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[char]!);
function render(value:Node):string {
  if (value.type==='text') {
    return (value.marks ?? []).reduce((text,mark)=>{
      const tag={bold:'strong',italic:'em',strike:'s',code:'code'}[mark.type];
      return tag?`<${tag}>${text}</${tag}>`:text;
    },escape(value.text ?? ''));
  }
  if (value.type==='hardBreak') return '<br>';
  const inner=(value.content ?? []).map(render).join('');
  const tag={paragraph:'p',bulletList:'ul',orderedList:'ol',listItem:'li',blockquote:'blockquote',codeBlock:'pre',heading:value.attrs?.level===3?'h3':'h2'}[value.type];
  return tag?`<${tag}>${inner}</${tag}>`:inner;
}
export function renderRichText(value:string) {
  if (value.startsWith('{')) {
    try {
      const doc=node.safeParse(JSON.parse(value));
      if (doc.success && doc.data.type==='doc') return render(doc.data);
    } catch {}
  }
  return value.split(/\n\n+/).map(line=>`<p>${escape(line).replace(/\n/g,'<br>')}</p>`).join('');
}
