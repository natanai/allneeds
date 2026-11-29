import type { Locator,Page } from '@playwright/test';
import { expect,test } from '../e2e/fixtures';

async function ready(page:Page,route:string){
 await page.goto(route);
 await expect(page.locator('html')).toHaveAttribute('data-app-state','ready',{timeout:20000});
 await expect(page.locator('#app-boot')).toBeHidden();
 await expect(page.getByLabel('Primary navigation magnets')).toHaveAttribute('data-ready','true');
}
async function editor(page:Page){
 await page.getByLabel('Primary navigation magnets').getByRole('button',{name:'Customizer',exact:true}).click();
 const panel=page.getByRole('dialog',{name:'Customizer'});
 await expect(panel).toBeVisible();
 return panel;
}
async function advanced(panel:Locator,target:string){
 const summary=panel.locator('summary:text-is("Advanced")');
 if(await summary.evaluate(el=>!el.parentElement?.hasAttribute('open')))await summary.click();
 await panel.getByRole('radio',{name:target,exact:true}).check();
}
async function setField(panel:Locator,hexValue:string){
 await advanced(panel,'Windows');
 await panel.getByLabel('Field color source',{exact:true}).selectOption('custom');
 const hex=panel.getByLabel('Field color hex',{exact:true});
 await hex.fill(hexValue);
 await hex.press('Enter');
 await expect(hex).toHaveValue(hexValue);
}
async function captureField(field:Locator){
 await expect(field).toBeVisible();
 return field.evaluate(el=>{
   const css=getComputedStyle(el);
   const icon=el.parentElement?.querySelector(':scope > svg');
   const stock=el.getAttribute('data-ui-owner')==='EditableText'?getComputedStyle(el.parentElement!).backgroundColor:css.backgroundColor;
   return {owner:el.getAttribute('data-ui-owner'),role:el.getAttribute('data-ui-role'),background:stock,ink:css.color,icon:icon?getComputedStyle(icon).stroke:null,font:css.fontFamily,selection:css.outlineStyle};
 });
}
const rgb=(hex:string)=>'rgb('+[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)).join(', ')+')';
for(const width of [390,1280])for(const preset of ['Default','Win95'])test('field color propagates to real fields and their search glyphs / '+preset+' / '+width,async({page},info)=>{
 test.setTimeout(120000);
 await page.setViewportSize({width,height:844});
 await page.emulateMedia({reducedMotion:'reduce'});
 await ready(page,'/needs');
 const panel=await editor(page);
 await panel.getByLabel('Preset',{exact:true}).selectOption(preset);
 await panel.getByRole('button',{name:'Close customizer'}).click();
 const evidence:{setting:string;value:string;route:string;paint:Awaited<ReturnType<typeof captureField>>}[]=[];
 const failures:string[]=[];
 for(const hex of ['#142C44','#FBEBCD']){
   await ready(page,'/needs');
   await editor(page);
   await setField(panel,hex);
   await panel.getByRole('button',{name:'Close customizer'}).click();
   for(const route of ['/needs','/feelings','/observations','/inventory','/alexithymia-support']){
     await ready(page,route);
     let field:Locator;
     if(route==='/needs')field=page.getByRole('searchbox',{name:'Search needs',exact:true});
     else if(route==='/feelings')field=page.getByRole('searchbox',{name:'Search feelings',exact:true});
     else if(route==='/observations')field=page.getByRole('textbox',{name:'What did you notice?',exact:true});
     else if(route==='/inventory'){
       await page.getByRole('tab',{name:/Strategies/}).click();
       field=page.getByRole('searchbox',{name:'Search saved strategies',exact:true});
     }else{
       await page.getByRole('button',{name:'Start check-in',exact:true}).click();
       field=page.getByRole('textbox',{name:'What happened?',exact:true});
     }
     await expect(page.locator('html')).toHaveCSS('--field-color',hex);
     const paint=await captureField(field);
     evidence.push({setting:'field',value:hex,route,paint});
     if(paint.background!==rgb(hex))failures.push(route+' '+hex+' expected field background '+rgb(hex)+' got '+paint.background);
     if(paint.icon!==null&&paint.icon!==paint.ink)failures.push(route+' '+hex+' icon '+paint.icon+' != field ink '+paint.ink);
     const expectedOwner=route==='/observations'?'EditableText':route==='/alexithymia-support'?'WritingField':'Field';
     if(paint.owner!==expectedOwner)failures.push(route+' expected owner '+expectedOwner+' got '+paint.owner);
   }
 }
 await info.attach('field-propagation',{body:JSON.stringify({preset,width,evidence,failures},null,2),contentType:'application/json'});
 expect(failures).toEqual([]);
});
