import {randomUUID} from 'node:crypto';
import {expect,test,type Page} from '@playwright/test';
import {and,eq,inArray} from 'drizzle-orm';
import sharp from 'sharp';
import {db,database} from '../../src/db';
import {content,contentMedia,inquiry,media,mediaTranslation,user} from '../../src/db/schema';
import {createUser,temporaryPassword} from '../../src/auth/provision';
import {deleteObject,temporaryKey} from '../../src/storage/r2';

const enabled=process.env.ALLOW_DEVELOPMENT_FIXTURES==='true' && process.env.VERCEL_ENV!=='production' && Boolean(process.env.DATABASE_URL);
const testUsers:string[]=[];
const createdSlugs:string[]=[];
const createdMessages:string[]=[];
const createdFiles:string[]=[];

test.skip(!enabled,'Requires the isolated development database');
test.afterAll(async()=>{
  if(!enabled)return;
  if(createdSlugs.length)await db().delete(content).where(inArray(content.slug,createdSlugs));
  if(createdMessages.length)await db().delete(inquiry).where(inArray(inquiry.email,createdMessages));
  if(createdFiles.length) {
    const files=await db().select().from(media).where(inArray(media.filename,createdFiles));
    for(const file of files) {
      await deleteObject(file.objectKey);
      await deleteObject(temporaryKey(file.objectKey));
      await db().delete(media).where(eq(media.id,file.id));
    }
  }
  if(testUsers.length)await db().delete(user).where(inArray(user.id,testUsers));
  await database().pool.end();
});

async function login(page:Page,role:'SUPER_ADMIN'|'MANAGER'|'EDITOR'='SUPER_ADMIN'){
  const email=role.toLowerCase()+'-'+randomUUID().slice(0,8)+'@example.test';
  const password=temporaryPassword();
  const next=temporaryPassword();
  testUsers.push(await createUser({email,password,role,name:'NEOSTACK QA'}));
  await page.goto('/admin/login');
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password',{exact:true}).fill(password);
  await page.getByRole('button',{name:'Sign in',exact:true}).click();
  await expect(page).toHaveURL(/\/admin\/password$/);
  await page.getByLabel('Current password').fill(password);
  await page.getByLabel('New password',{exact:true}).fill(next);
  await page.getByLabel('Confirm password').fill(next);
  await page.getByRole('button',{name:'Save changes'}).click();
  await expect(page).toHaveURL(/\/admin$/);
}
async function titles(page:Page,base:string){
  for(const [locale,title] of [['English',base],['ქართული','ტესტი '+base],['Русский','Тест '+base]]){
    await page.getByRole('tab',{name:locale,exact:true}).click();
    const panel=page.getByRole('tabpanel',{name:locale,exact:true});
    await panel.getByLabel('Title',{exact:true}).fill(title);
    await panel.getByLabel('Summary',{exact:true}).fill('Integration test summary for '+title);
  }
}

test('protects admin and publishes, updates and unpublishes a translated service',async({page,request},info)=>{
  await page.goto('/admin/services');
  await expect(page).toHaveURL(/\/admin\/login$/);
  expect((await request.get('/api/admin/export')).status()).toBe(403);
  expect((await request.post('/api/admin/media',{data:{action:'delete',id:randomUUID()},headers:{Origin:'http://localhost:3000'}})).status()).toBe(403);
  await login(page);
  await page.screenshot({path:info.outputPath('admin-dashboard.png')});
  const slug='qa-service-'+randomUUID().slice(0,8);
  createdSlugs.push(slug);
  await page.goto('/admin/services/new');
  await page.getByLabel('URL slug').fill(slug);
  await titles(page,'QA engineering service');
  await page.getByLabel('Published',{exact:true}).check();
  await page.getByRole('button',{name:'Save changes'}).click();
  await expect(page).toHaveURL(/saved=1$/);
  const editor=page.url();
  await page.screenshot({path:info.outputPath('admin-editor.png')});
  await page.goto('/en/services/'+slug);
  await expect(page.getByRole('heading',{name:'QA engineering service',exact:true})).toBeVisible();
  await page.goto('/ru/services/'+slug);
  await expect(page.getByRole('heading',{name:'Тест QA engineering service'})).toBeVisible();
  await page.goto(editor);
  await page.getByRole('tab',{name:/English/}).click();
  await page.getByRole('tabpanel',{name:/English/}).getByLabel('Title',{exact:true}).fill('Updated QA service');
  await page.getByRole('button',{name:'Save changes'}).click();
  await expect(page.getByRole('heading',{name:'Updated QA service'})).toBeVisible();
  await page.getByLabel('Published',{exact:true}).uncheck();
  await page.getByRole('button',{name:'Save changes'}).click();
  await expect(page.getByLabel('Published',{exact:true})).not.toBeChecked();
  await expect.poll(async()=>{
    const [row]=await db().select({published:content.published}).from(content).where(and(eq(content.slug,slug),eq(content.kind,'services')));
    return row?.published;
  }).toBe(false);
  await page.goto('/en/services/'+slug);
  await expect(page.getByRole('heading',{name:'This page could not be found.'})).toBeVisible();
});

test('persists an inquiry, displays it in the inbox and changes its status',async({page},info)=>{
  const email='qa-inquiry-'+randomUUID().slice(0,8)+'@example.test';
  createdMessages.push(email);
  await page.goto('/en/contact');
  await page.getByLabel('Full name').fill('NEOSTACK QA Inquiry');
  await page.getByLabel('Email',{exact:false}).first().fill(email);
  await page.getByLabel('Tell us about your project').fill('Integration verification for a commercial structured cabling project.');
  await page.getByLabel('I acknowledge the privacy policy.').check();
  await page.getByRole('button',{name:'Send inquiry'}).click();
  await expect(page.getByRole('status')).toContainText('Your inquiry has been received.');
  const [saved]=await db().select().from(inquiry).where(eq(inquiry.email,email));
  expect(saved).toBeTruthy();
  await login(page,'MANAGER');
  await page.goto('/admin/services/new');
  await expect(page).toHaveURL(/\/admin$/);
  await page.goto('/admin/messages');
  await expect(page.getByRole('link',{name:/NEOSTACK QA Inquiry/})).toBeVisible();
  await page.screenshot({path:info.outputPath('admin-inbox.png')});
  await page.getByRole('link',{name:/NEOSTACK QA Inquiry/}).click();
  await page.getByLabel('Status',{exact:true}).selectOption('in_progress');
  await page.getByLabel('Read',{exact:true}).check();
  await page.getByLabel('Internal note').fill('QA reviewed this inquiry.');
  await page.getByRole('button',{name:'Save changes'}).click();
  await expect(page.getByText('QA reviewed this inquiry.',{exact:true})).toBeVisible();
  const [updated]=await db().select().from(inquiry).where(eq(inquiry.id,saved.id));
  expect(updated.status).toBe('in_progress');
});

test('crops an R2 upload inside a published project gallery without modifying the original',async({page,browser},info)=>{
  test.skip(!process.env.R2_ACCESS_KEY_ID,'Requires Cloudflare R2 credentials');
  await login(page,'EDITOR');
  const name='qa-'+randomUUID().slice(0,8);
  const filename=name+'.png';
  const secondFilename=name+'-detail.png';
  const croppedFilename=name+'-crop.webp';
  createdFiles.push(filename,secondFilename,croppedFilename);
  const slug='qa-project-'+randomUUID().slice(0,8);
  createdSlugs.push(slug);
  const blue=await sharp({create:{width:80,height:120,channels:3,background:'#2255dd'}}).png().toBuffer();
  const detail=await sharp({create:{width:160,height:120,channels:3,background:'#29a55a'}}).png().toBuffer();
  const image=await sharp({create:{width:160,height:120,channels:3,background:'#e52c34'}})
    .composite([{input:blue,left:80,top:0}]).png().toBuffer();
  await page.goto('/admin/media');
  await page.getByLabel('Image',{exact:true}).setInputFiles([
    {name:filename,mimeType:'image/png',buffer:image},
    {name:secondFilename,mimeType:'image/png',buffer:detail},
  ]);
  await page.getByRole('button',{name:'Upload images'}).click();
  await expect(page.getByText(secondFilename,{exact:true})).toBeVisible();
  const [file]=await db().select().from(media).where(eq(media.filename,filename));
  const [second]=await db().select().from(media).where(eq(media.filename,secondFilename));
  expect(file.status).toBe('ready');
  expect(second.status).toBe('ready');
  const origin=await page.evaluate(()=>location.origin);
  const headers={Origin:origin};
  const alt={ka:'ტესტის ალტერნატიული ტექსტი',en:'Blue panel crop test',ru:'Тестовый синий фрагмент'};
  expect((await page.request.post('/api/admin/media',{headers,data:{action:'alt',id:file.id,alt}})).status()).toBe(200);
  await page.goto('/admin/projects/new');
  await page.getByLabel('URL slug').fill(slug);
  await titles(page,'QA gallery project');
  for (const id of [file.id,second.id]) {
    await page.getByRole('combobox',{name:'Image',exact:true}).selectOption(id);
    await page.getByRole('button',{name:'Image',exact:true}).click();
  }
  await page.getByLabel('Published',{exact:true}).check();
  await page.getByRole('button',{name:'Save changes'}).click();
  await expect(page).toHaveURL(/saved=1$/);
  const badCrop=await page.request.post('/api/admin/media',{headers,data:{action:'crop',id:file.id,region:{left:150,top:0,width:30,height:30}}});
  expect(badCrop.status()).toBe(422);
  const cropButton=page.getByRole('button',{name:'Crop image: '+filename,exact:true});
  await cropButton.click();
  let dialog=page.getByRole('dialog',{name:'Crop image'});
  await dialog.getByRole('button',{name:'1:1',exact:true}).click();
  await expect(dialog.getByLabel('Width')).toHaveValue('120');
  await dialog.getByRole('button',{name:'Cancel'}).click();
  await expect(cropButton).toBeFocused();
  await cropButton.click();
  dialog=page.getByRole('dialog',{name:'Crop image'});
  await dialog.getByRole('button',{name:'1:1',exact:true}).click();
  await dialog.getByLabel('Width').fill('80');
  await dialog.getByLabel('Height').fill('80');
  const stage=(await dialog.getByTestId('crop-stage').boundingBox())!;
  await page.mouse.move(stage.x+stage.width*.375,stage.y+stage.height/3);
  await page.mouse.down();
  await page.mouse.move(stage.x+stage.width*.75,stage.y+stage.height/2,{steps:6});
  await page.mouse.up();
  await expect(dialog.getByLabel('Left')).toHaveValue('80');
  await expect(dialog.getByLabel('Top')).toHaveValue('20');
  await dialog.screenshot({path:info.outputPath('project-crop-editor.png')});
  await dialog.getByRole('button',{name:'Apply crop'}).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('button',{name:'Crop image: '+croppedFilename,exact:true})).toBeVisible();
  const [cropped]=await db().select().from(media).where(eq(media.filename,croppedFilename));
  expect(cropped).toMatchObject({status:'ready',width:80,height:80,mime:'image/webp'});
  const translations=await db().select().from(mediaTranslation).where(eq(mediaTranslation.mediaId,cropped.id));
  expect(Object.fromEntries(translations.map(row=>[row.locale,row.alt]))).toEqual(alt);

  const visitor=await browser.newContext({baseURL:origin});
  try {
    expect((await visitor.request.get('/api/media/'+cropped.id)).status()).toBe(404);
    expect((await visitor.request.get('/api/media/'+file.id)).status()).toBe(200);
    expect((await visitor.request.post('/api/admin/media',{headers,data:{action:'crop',id:file.id,region:{left:0,top:0,width:10,height:10}}})).status()).toBe(403);
  } finally {
    await visitor.close();
  }
  await page.getByRole('button',{name:'Save changes'}).click();
  await expect(page.getByRole('button',{name:'Crop image: '+croppedFilename,exact:true})).toBeVisible();
  const [project]=await db().select().from(content).where(eq(content.slug,slug));
  await expect.poll(async()=>{
    const rows=await db().select().from(contentMedia).where(eq(contentMedia.contentId,project.id));
    return rows.sort((a,b)=>a.sort-b.sort).map(row=>row.mediaId);
  }).toEqual([cropped.id,second.id]);

  const deletion=await page.request.post('/api/admin/media',{headers,data:{action:'delete',id:cropped.id}});
  expect(deletion.status()).toBe(409);
  const invalid=await page.request.post('/api/admin/media',{headers,data:{action:'prepare',filename:'no.svg',mime:'image/svg+xml',size:16,folder:'general',alt:{ka:'',en:'',ru:''}}});
  expect(invalid.status()).toBe(422);
  const publishedVisitor=await browser.newContext({baseURL:origin,viewport:{width:1440,height:1000}});
  try {
    const publicPage=await publishedVisitor.newPage();
    await publicPage.goto('/en/projects/'+slug);
    await publicPage.getByRole('button',{name:'Image gallery 1'}).click();
    const gallery=publicPage.getByRole('dialog',{name:'Image gallery'});
    await expect(gallery).toBeVisible();
    const displayed=gallery.getByRole('img',{name:alt.en});
    await expect(displayed).toHaveAttribute('src','/api/media/'+cropped.id);
    await expect.poll(()=>displayed.evaluate(element=>(element as HTMLImageElement).naturalWidth)).toBe(80);
    await publicPage.screenshot({path:info.outputPath('project-cropped-gallery.png')});
    expect((await publishedVisitor.request.get('/api/media/'+cropped.id)).status()).toBe(200);
    expect((await publishedVisitor.request.get('/api/media/'+file.id)).status()).toBe(404);
  } finally {
    await publishedVisitor.close();
  }
  const croppedResponse=await page.request.get('/api/media/'+cropped.id);
  const originalResponse=await page.request.get('/api/media/'+file.id);
  expect(originalResponse.status()).toBe(200);
  const output=await croppedResponse.body();
  expect(await sharp(output).metadata()).toMatchObject({width:80,height:80,format:'webp'});
  const [red,,blueChannel]=await sharp(output).extract({left:40,top:40,width:1,height:1}).raw().toBuffer();
  expect(blueChannel).toBeGreaterThan(red+100);
  expect(await sharp(await originalResponse.body()).metadata()).toMatchObject({width:160,height:120,format:'png'});
});
