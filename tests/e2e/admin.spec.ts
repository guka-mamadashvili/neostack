import {randomUUID} from 'node:crypto';
import {expect,test,type Page} from '@playwright/test';
import {and,eq,inArray} from 'drizzle-orm';
import sharp from 'sharp';
import {db,database} from '../../src/db';
import {content,inquiry,media,user} from '../../src/db/schema';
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

test('uploads and validates R2 images, publishes a project gallery, and rejects referenced deletion',async({page})=>{
  test.skip(!process.env.R2_ACCESS_KEY_ID,'Requires Cloudflare R2 credentials');
  await login(page,'EDITOR');
  const filename='qa-'+randomUUID().slice(0,8)+'.png';
  createdFiles.push(filename);
  const slug='qa-project-'+randomUUID().slice(0,8);
  createdSlugs.push(slug);
  const image=await sharp({create:{width:160,height:120,channels:3,background:'#e52c34'}}).png().toBuffer();
  await page.goto('/admin/media');
  await page.getByLabel('Image',{exact:true}).setInputFiles({name:filename,mimeType:'image/png',buffer:image});
  await page.getByRole('button',{name:'Upload images'}).click();
  await expect(page.getByText(filename,{exact:true})).toBeVisible();
  const [file]=await db().select().from(media).where(eq(media.filename,filename));
  expect(file.status).toBe('ready');
  await page.goto('/admin/projects/new');
  await page.getByLabel('URL slug').fill(slug);
  await titles(page,'QA gallery project');
  await page.getByRole('combobox',{name:'Image',exact:true}).selectOption(file.id);
  await page.getByRole('button',{name:'Image',exact:true}).click();
  await page.getByLabel('Published',{exact:true}).check();
  await page.getByRole('button',{name:'Save changes'}).click();
  await expect(page).toHaveURL(/saved=1$/);
  const deletion=await page.request.post('/api/admin/media',{data:{action:'delete',id:file.id},headers:{Origin:'http://localhost:3000'}});
  expect(deletion.status()).toBe(409);
  const invalid=await page.request.post('/api/admin/media',{data:{action:'prepare',filename:'no.svg',mime:'image/svg+xml',size:16,folder:'general',alt:{ka:'',en:'',ru:''}},headers:{Origin:'http://localhost:3000'}});
  expect(invalid.status()).toBe(422);
  await page.goto('/en/projects/'+slug);
  await page.getByRole('button',{name:'Image gallery 1'}).click();
  await expect(page.getByRole('dialog',{name:'Image gallery'})).toBeVisible();
  expect((await page.request.get('/api/media/'+file.id)).status()).toBe(200);
});
