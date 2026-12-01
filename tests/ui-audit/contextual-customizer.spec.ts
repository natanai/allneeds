import {expect,test} from '../e2e/fixtures';
import {pageAppearance,pageKeys} from '../../src/features/customizer/pageAppearance';
for(const width of [390,1280])for(const route of ['/','/alexithymia-support','/needs','/observations','/inventory/journal'])test('contextual device review / '+route+' / '+width,async({page},info)=>{
 await page.setViewportSize({width,height:844});
 await page.goto(route);
 await expect(page.locator('html')).toHaveAttribute('data-app-state','ready');
 const nav=page.getByLabel('Primary navigation magnets');
 await nav.getByRole('button',{name:'Customizer',exact:true}).click();
 const panel=page.getByRole('dialog',{name:'Customizer'});
 await expect(panel.locator('[data-customizer-page]')).toHaveCount(1);
 await expect(panel.locator('[data-customizer-global]')).toHaveCount(1);
 const target=panel.getByLabel('Page to customize',{exact:true});
 const key=pageKeys.find(k=>pageAppearance[k].path===route)!;
 await expect(target).toHaveValue(key);
 const local=panel.getByRole('region',{name:pageAppearance[key].label+' settings',exact:true});
 await expect(local).toBeVisible();
 await expect(local.locator('[data-page-part="display"]').first()).toBeVisible();
 await expect(panel.getByRole('region',{name:'Site-wide settings',exact:true})).toBeVisible();
 await page.screenshot({path:info.outputPath('contextual.png')});
 const body=panel.locator('[data-customizer-scroll-body]');
 await body.evaluate(el=>el.scrollTop=el.scrollHeight);
 const box=await panel.boundingBox(),close=await panel.getByRole('button',{name:'Close customizer'}).boundingBox();
 expect(close!.y).toBeGreaterThanOrEqual(box!.y);
 expect(close!.y+close!.height).toBeLessThanOrEqual(box!.y+box!.height);
 await panel.getByRole('button',{name:'Close customizer'}).click();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 if(route==='/alexithymia-support'){
  const frame=page.locator('main article[data-page-material="device"]');
  const display=frame.locator('[data-ui-owner="PageFrameDisplay"]').first();
  await expect(display).toBeVisible();
  expect(await display.evaluate(el=>getComputedStyle(el).boxShadow)).not.toBe('none');
  await page.screenshot({path:info.outputPath('check-in-intro.png')});
  await page.getByRole('button',{name:'Start check-in',exact:true}).click();
  await expect(page.getByRole('textbox',{name:'What happened?',exact:true})).toBeVisible();
  await page.screenshot({path:info.outputPath('check-in-stage.png')});
 }
});