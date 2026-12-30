import {describe,expect,it} from 'vitest';
import sharp from 'sharp';
import {csvCell} from '@/admin/format';
import {inquiryInput} from '@/content/inquiry';
import {renderRichText} from '@/content/rich-text';
import {allowedImage,validateImage} from '@/storage/r2';

describe('inquiry input',()=>{
  const valid={name:'QA Visitor',company:'',email:'qa@example.test',phone:'',service:'',projectType:'',message:'A question about structured cabling.',privacy:true,website:'',locale:'en',source:'/en/contact'};
  it('requires meaningful text, consent and a localized source',()=>{
    expect(inquiryInput.safeParse(valid).success).toBe(true);
    expect(inquiryInput.safeParse({...valid,message:'Short'}).success).toBe(false);
    expect(inquiryInput.safeParse({...valid,privacy:false}).success).toBe(false);
    expect(inquiryInput.safeParse({...valid,source:'https://example.test'}).success).toBe(false);
  });
});

describe('rendering and export',()=>{
  it('escapes ordinary text and structured editor content',()=>{
    expect(renderRichText('<script>untrusted</script>')).toContain('&lt;script&gt;');
    expect(renderRichText(JSON.stringify({type:'doc',content:[{type:'paragraph',content:[{type:'text',text:'<img>',marks:[{type:'bold'}]}]}]}))).toBe('<p><strong>&lt;img&gt;</strong></p>');
  });
  it('neutralizes spreadsheet formulas and preserves CSV quoting',()=>{
    expect(csvCell('  =1+2')).toBe('"\'  =1+2"');
    expect(csvCell('She said "yes"')).toBe('"She said ""yes"""');
  });
});

describe('media validation',()=>{
  it('verifies decoded format and dimensions',async()=>{
    const image=await sharp({create:{width:24,height:20,channels:3,background:'#de202a'}}).png().toBuffer();
    expect(allowedImage('sample.png','image/png',image.length)).toBe(true);
    expect(allowedImage('sample.svg','image/svg+xml',50)).toBe(false);
    await expect(validateImage(image,'image/jpeg')).rejects.toThrow();
    await expect(validateImage(image,'image/png')).resolves.toMatchObject({width:24,height:20});
  });
});
