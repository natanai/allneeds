import { test, expect } from './fixtures';
import { pageMaterials } from '../../src/features/customizer/pageAppearance';
test('contextual devices edit one saved recipe without affecting other routes',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.goto('/alexithymia-support');
  const frame=page.locator('article[data-page-material]');
  await expect(frame).toHaveAttribute('data-page-material','device');
  await expect(frame).toHaveCSS('--page-housing-pigment','#D6382C');
  const nav=page.getByLabel('Primary navigation magnets');
  await nav.getByRole('button',{name:'Customizer',exact:true}).click();
  const panel=page.getByRole('dialog',{name:'Customizer'});
  const local=panel.getByRole('region',{name:'Check-in settings'});
  await expect(local.getByLabel('Page to customize')).toHaveValue('pageCheckIn');
  const material=local.getByLabel('Check-in material');
  await expect(material).toHaveValue('device');
  await local.getByLabel('Feelings housing source').selectOption('custom');
  const hex=local.getByLabel('Feelings housing hex');
  await hex.fill('#2468AC');
  await hex.press('Enter');
  await expect(frame).toHaveCSS('--page-housing-pigment','#2468AC');
  await material.selectOption('paper');
  await expect(frame).toHaveAttribute('data-page-material','paper');
  await expect(page.locator('main')).toHaveCSS('background-color','rgba(0, 0, 0, 0)');
  await local.getByLabel('Page to customize').selectOption('pageObservations');
  const observations=panel.getByRole('region',{name:'Observations settings'});
  await observations.getByLabel('Observations material').selectOption('board');
  await expect(frame).toHaveAttribute('data-page-material','paper');
  await panel.getByRole('button',{name:'Close customizer'}).click();
  await page.goto('/observations');
  await expect(page.locator('main [data-ui-owner="PageFrame"]').first()).toHaveAttribute('data-page-material','board');
  await page.goto('/needs');
  await expect(page.locator('main [data-ui-owner="PageFrame"]').first()).toHaveAttribute('data-page-material','device');
  await page.goto('/alexithymia-support');
  await expect(frame).toHaveAttribute('data-page-material','paper');
  await page.getByRole('button',{name:'Start check-in',exact:true}).click();
  await page.getByRole('textbox',{name:'What happened?',exact:true}).fill('A test observation');
  await page.getByRole('button',{name:'Customize this page'}).click();
  await expect(panel).toBeVisible();
  await local.getByLabel('Check-in material').selectOption('device');
  await expect(frame).toHaveAttribute('data-page-material','device');
  await expect(frame).toHaveAttribute('data-page-immersive','true');
  await expect(frame).toHaveCSS('border-bottom-width','0px');
  await expect(frame).toHaveCSS('--page-housing-pigment','#2468AC');
  await expect(frame.locator('header[data-page-part="controls"]')).toHaveCSS('background-color','rgb(36, 104, 172)');
  await panel.getByRole('button',{name:'Close customizer'}).click();
  await expect(page.getByRole('textbox',{name:'What happened?',exact:true})).toHaveValue('A test observation');
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
});

for(const width of [320,390]) test('active Check-in retains input and stage across all materials at '+width+'px',async({page})=>{
  await page.setViewportSize({width,height:844});
  await page.goto('/alexithymia-support');
  await page.getByRole('button',{name:'Start check-in',exact:true}).click();
  const observation=page.getByRole('textbox',{name:'What happened?',exact:true});
  await observation.fill('A sample observation for material verification.');
  // Focused writing moves the keys, but the header remains independently hittable.
  const header = page.locator('article[data-page-immersive="true"] > header[data-page-part="controls"]');
  const keys = page.locator('article[data-page-immersive="true"] > footer[data-page-part="controls"]');
  const display = page.locator('article[data-page-immersive="true"] > [data-page-part="display"]');
  await expect.poll(async()=>{
    const [h,k,d]=await Promise.all([header.boundingBox(),keys.boundingBox(),display.boundingBox()]);
    return !!(h&&k&&d&&h.y+h.height<=k.y+1&&k.y+k.height<=d.y+1);
  }).toBe(true);
  const panel=page.getByRole('dialog',{name:'Customizer'});
  const frame=page.locator('article[data-page-immersive="true"]');
  const swap=async(material:string)=>{
    await page.getByRole('button',{name:'Customize this page'}).click();
    await panel.getByRole('region',{name:'Check-in settings'}).getByLabel('Check-in material',{exact:true}).selectOption(material);
    await panel.getByRole('button',{name:'Close customizer'}).click();
    await expect(frame).toHaveAttribute('data-page-material',material);
    const header=frame.locator('header[data-page-part="controls"]');
    await expect(header).toBeVisible();
    expect(await header.evaluate(el=>{const css=getComputedStyle(el);return css.backdropFilter||css.getPropertyValue('-webkit-backdrop-filter')||'none';})).toBe('none');
    await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
  };
  for(const material of Object.keys(pageMaterials)){
    await swap(material);
    await expect(observation).toHaveValue('A sample observation for material verification.');
    await expect(frame).toHaveAttribute('data-workflow-stage','1');
  }
  await page.getByRole('button',{name:'Continue',exact:true}).click();
  for(const material of Object.keys(pageMaterials)){
    await swap(material);
    await expect(frame).toHaveAttribute('data-workflow-stage','2');
    await expect(page.getByRole('button',{name:/Body clues/})).toBeVisible();
    await expect(page.getByRole('button',{name:'Continue to words',exact:true})).toBeVisible();
  }
  await page.getByRole('button',{name:'Back',exact:true}).click();
  await expect(observation).toHaveValue('A sample observation for material verification.');
});

 test('page instruments cycle independently and site-wide settings stay below',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.goto('/alexithymia-support');
  await page.getByLabel('Primary navigation magnets').getByRole('button',{name:'Customizer',exact:true}).click();
  const panel=page.getByRole('dialog',{name:'Customizer'});
  const local=panel.getByRole('region',{name:'Check-in settings',exact:true});
  await expect(local).toHaveAttribute('data-customizer-layout','measure');
  await expect(panel.getByRole('region',{name:'Site-wide settings'})).toBeVisible();
  await local.getByLabel('Check-in display',{exact:true}).selectOption('lcd');
  await expect(page.locator('main article[data-page-material="device"]')).toHaveAttribute('data-device-display-kind','lcd');
  await expect(local).toHaveAttribute('data-device-display-kind','lcd');
  await local.getByRole('button',{name:'Previous page settings'}).click();
  const observations=panel.getByRole('region',{name:'Observations settings',exact:true});
  await expect(observations).toHaveAttribute('data-customizer-layout','writing');
  await observations.getByLabel('Observations material').selectOption('board');
  await observations.getByRole('button',{name:'Next page settings'}).click();
  await expect(local.getByLabel('Check-in display')).toHaveValue('lcd');
  await panel.getByRole('button',{name:'Close customizer'}).click();
  await page.reload();
  await expect(page.locator('main article[data-page-material="device"]')).toHaveAttribute('data-device-display-kind','lcd');
  await page.goto('/observations');
  await expect(page.locator('main [data-ui-owner="PageFrame"]').first()).toHaveAttribute('data-page-material','board');
 });

 test('page-local Need artwork control changes only the Need page and can follow the site again',async({page})=>{
  await page.goto('/needs');
  const main=page.locator('main');
  const root=page.locator('html');
  await expect(root).toHaveCSS('--need-art-strength','0.68');
  await page.getByLabel('Primary navigation magnets').getByRole('button',{name:'Customizer',exact:true}).click();
  const panel=page.getByRole('dialog',{name:'Customizer'});
  const local=panel.getByRole('region',{name:'Needs settings',exact:true});
  const slider=local.getByRole('slider',{name:'Needs need artwork strength',exact:true});
  await slider.fill('15');
  await expect(main).toHaveCSS('--need-art-strength','0.15');
  await expect(root).toHaveCSS('--need-art-strength','0.68');
  await expect(local.locator('[data-magnet-specimen]')).toHaveCSS('--need-art-strength','0.15');
  await panel.getByRole('button',{name:'Close customizer'}).click();
  await page.goto('/feelings');
  await expect(page.locator('main')).toHaveCSS('--need-art-strength','0.68');
  await page.goto('/needs');
  await expect(page.locator('main')).toHaveCSS('--need-art-strength','0.15');
  await page.getByLabel('Primary navigation magnets').getByRole('button',{name:'Customizer',exact:true}).click();
  await local.getByRole('button',{name:'Follow site',exact:true}).click();
  await expect(page.locator('main')).toHaveCSS('--need-art-strength','0.68');
 });
