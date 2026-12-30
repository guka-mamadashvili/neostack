import {expect,test} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const sizes=[320,375,390,430,768,1024,1280,1440,1920,2560];

test('localized sections fit every requested viewport',async({page},info)=>{
  for(const locale of ['ka','en','ru']) {
    await page.goto('/'+locale);
    await expect(page.locator('html')).toHaveAttribute('lang',locale);
    await expect(page.getByRole('heading',{level:1})).toBeVisible();
    await page.evaluate(()=>document.fonts.ready);
    for(const width of sizes) {
      await page.setViewportSize({width,height:900});
      await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth-window.innerWidth),{message:`${locale} ${width}px`}).toBeLessThanOrEqual(0);
    }
  }
  await page.setViewportSize({width:390,height:844});
  await page.goto('/en');
  await expect(page.getByRole('heading',{level:1})).toBeVisible();
  await page.screenshot({path:info.outputPath('mobile-home.png'),animations:'disabled'});
  await page.getByRole('button',{name:'Menu',exact:true}).click();
  await expect(page.getByRole('dialog',{name:'Menu'})).toBeVisible();
  await page.screenshot({path:info.outputPath('mobile-navigation.png')});
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog',{name:'Menu'})).toBeHidden();
});

test('maintains language route, theme and selected diagram layer',async({page},info)=>{
  await page.goto('/en/services/structured-cabling');
  await page.getByLabel('Language · EN',{exact:true}).click();
  await page.getByRole('link',{name:'Русский'}).click();
  await expect(page).toHaveURL(/\/ru\/services\/structured-cabling$/);
  await page.goto('/');
  await expect(page).toHaveURL(/\/ru$/);
  await page.goto('/en');
  await page.getByRole('button',{name:'Automation',exact:true}).click();
  await expect(page.getByRole('button',{name:'Automation',exact:true})).toHaveAttribute('aria-pressed','true');
  await page.screenshot({path:info.outputPath('dark-home.png'),animations:'disabled'});
  await page.getByLabel('Color theme').click();
  await page.getByRole('button',{name:'Light',exact:true}).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme','light');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme','light');
  await expect(page.getByRole('heading',{level:1})).toBeVisible();
  await page.screenshot({path:info.outputPath('light-home.png'),animations:'disabled'});
  const audit=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();
  expect(audit.violations.map(item=>item.id)).toEqual([]);
});

test('renders localized catalog, project and contact routes',async({page},info)=>{
  const routes=['services','services/structured-cabling','projects','projects/commercial-building-study','contact','about','industries','industries/hospitality','partners','privacy'];
  for(const locale of ['en','ka','ru']) for(const route of routes){
    const result=await page.goto('/'+locale+'/'+route);
    expect(result?.status(),locale+'/'+route).toBe(200);
    await expect(page.getByRole('heading',{level:1})).toBeVisible();
    if(locale==='en'&&routes.indexOf(route)<5)await page.screenshot({path:info.outputPath(route.replaceAll('/','-')+'.png'),animations:'disabled'});
  }
  const notFound=await page.goto('/en/services/absent');
  await expect(page.getByRole('heading',{name:'This page could not be found.'})).toBeVisible();
  expect([200,404]).toContain(notFound?.status());
});

test('keeps Georgian section headings readable and words together',async({page},info)=>{
  for (const section of ['about','services','projects','industries','partners','contact']) {
    await page.goto('/ka/'+section);
    const heading=page.getByRole('heading',{level:1});
    await expect(heading).toBeVisible();
    await page.evaluate(()=>document.fonts.ready);
    for (const width of [320,390,768,1536,1920]) {
      await page.setViewportSize({width,height:900});
      const layout=await heading.evaluate(element=>{
        const text=element.firstChild;
        if (!text || text.nodeType!==Node.TEXT_NODE) throw new Error('Section title text is missing');
        const wordRange=document.createRange();
        const splitWords=Array.from((text.textContent??'').matchAll(/\S+/g)).filter(word=>{
          wordRange.setStart(text,word.index);
          wordRange.setEnd(text,word.index+word[0].length);
          return wordRange.getClientRects().length>1;
        }).map(word=>word[0]);
        return {splitWords,fontSize:parseFloat(getComputedStyle(element).fontSize),overflow:element.scrollWidth>element.clientWidth};
      });
      expect(layout.splitWords,`${section} at ${width}px`).toEqual([]);
      expect(layout.overflow,`${section} at ${width}px`).toBe(false);
      expect(layout.fontSize).toBeLessThanOrEqual(68);
      if (width===390 || width===1536) await page.locator('.section-hero').screenshot({path:info.outputPath(`${section}-${width}.png`)});
    }
  }
});
