import type { SharedFeedStrategy } from '../../src/app/appResources';
import { attachUiAudit } from './uiAuditCapture';
import { themeCssValues, THEME_KEY, type ThemeState } from '../../src/features/customizer/customizerSettings';
import { appearanceAttributes, type AppearanceKey } from '../../src/features/customizer/appearanceOptions';
import { expect, test as base, type Locator, type Page } from '@playwright/test';

const reviewedSharedStrategies: SharedFeedStrategy[] = [
  { id: 37, title: 'Read a character driven novel', body: 'Read a story whose characters feel meaningful.', needIds: ['connection'], visibility: 'public', contributor: { name: 'Nat', location: 'Missouri' } },
  { id: 36, title: 'Play a social video game', body: 'Play with other people or spend time with familiar characters.', needIds: ['connection'], visibility: 'public', contributor: { name: 'Nat', location: 'Missouri' } },
  { id: 16, title: 'Call a parent', body: 'Call a parent you trust and let yourself hear their care.', needIds: ['support'], visibility: 'public', contributor: { name: 'Nat', location: 'Missouri' } },
  { id: 10, title: 'Call a friend', body: 'Trust us, they want to hear from you <3', needIds: ['connection', 'support'], visibility: 'public', contributor: { name: 'Nat', location: 'Missouri' } },
];

// Explicit credentialed CORS contract for the synthetic public feed.
const feedPattern='https://backend.allneeds.app/api/strategies/feed**';
function feedHeaders(origin='http://127.0.0.1:4191',requestedHeaders='cache-control, pragma, content-type'){
  return {'access-control-allow-origin':origin,'access-control-allow-credentials':'true',
    'access-control-allow-methods':'GET, OPTIONS','access-control-allow-headers':requestedHeaders,
    'cache-control':'no-store','vary':'Origin'};
}
export async function routeSafetyStack(page: Page) {
  // Unattributed feed entries follow the named submission in the deck.
  return routeReviewedSharedStrategies(page, [1, 2, 3, 4].map(id => ({
    id, title: `Shared example ${id}`, body: `Test card ${id}`, needIds: ['safety'], visibility: 'public',
  })));
}

export async function routeReviewedSharedStrategies(page: Page, strategies = reviewedSharedStrategies) {
  const requests:{method:string;fulfilled:boolean}[]=[];
  await page.unroute(feedPattern);
  await page.route(feedPattern, async route=>{
    const request=route.request();
    const headers=request.headers();
    const entry={method:request.method(),fulfilled:false};
    requests.push(entry);
    const cors=feedHeaders(headers.origin??'http://127.0.0.1:4191',headers['access-control-request-headers']);
    if(request.method()==='OPTIONS')await route.fulfill({status:204,headers:cors});
    else await route.fulfill({status:200,contentType:'application/json',headers:cors,body:JSON.stringify({status:'ok',strategies})});
    entry.fulfilled=true;
  });
  return requests;
}

/** Paint comparisons use the actual app's public-feed hydration path, not
 * injected DOM. Transport and refresh are separately exercised in browser. */
export async function seedReviewedSharedFeed(page:Page){
  await page.addInitScript(strategies=>{
    if(location.pathname!=='/feed')return;
    localStorage.setItem('allneeds:shared-feed:public-recent:v1',JSON.stringify({version:1,fetchedAt:Date.now(),strategies}));
  },reviewedSharedStrategies);
}

export const test = base.extend({
  page: async ({ page }, use, info) => {
    const finishAudit = await attachUiAudit(page, info);
    await page.route(feedPattern, async route=>{
      const request=route.request(),headers=request.headers();
      const cors=feedHeaders(headers.origin??'http://127.0.0.1:4191',headers['access-control-request-headers']);
      if(request.method()==='OPTIONS')await route.fulfill({status:204,headers:cors});
      else await route.fulfill({status:200,contentType:'application/json',headers:cors,body:JSON.stringify({status:'ok',strategies:[]})});
    });
    try { await use(page); } finally { await finishAudit(); }
  },
});

export { expect };

export async function openInventoryOptions(page: Page) {
  const toggle = page.getByRole('button', { name: 'Inventory options', exact: true });
  if (await toggle.getAttribute('aria-expanded') !== 'true') await toggle.click();
}

/** Scroll a packed word clear of the fixed app bar and action area. */
export async function revealWordControl(control: Locator) {
  await expect(control).toBeVisible();
  await expect.poll(() => control.evaluate((element) => {
    element.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
    const { x, y, width, height } = element.getBoundingClientRect();
    return element.contains(document.elementFromPoint(x + width / 2, y + height / 2));
  })).toBe(true);
}

/** Review tests may arrive from Words or resume a saved composer. */
export async function openCheckInReview(page: Page) {
  const next = page.getByRole('button', { name: 'Continue to your words', exact: true });
  if (await next.isVisible()) await next.click();
  await expect(page.getByRole('heading', { name: 'Your check-in', exact: true })).toBeVisible();
}

/** Enter or resume the real Clues stage; wait for each route transition
 * rather than sampling an optional locator immediately after a click. */
export async function openCheckInClues(page:Page) {
  const frame=page.locator('article[data-workflow-stage]');
  const entry=page.getByRole('button',{name:/^(?:Start check-in|Continue previous check-in)$/});
  await expect(frame.or(entry)).toBeVisible({timeout:20000});
  if(await entry.isVisible())await entry.click();
  await expect(frame).toBeVisible({timeout:20000});
  await expect(frame).toHaveAttribute('data-workflow-stage',/^[12]$/);
  if(await frame.getAttribute('data-workflow-stage')==='1'){
    await frame.getByRole('button',{name: 'Continue',exact:true}).click();
  }
  await expect(frame).toHaveAttribute('data-workflow-stage','2');
  await expect(frame.getByRole('button',{name:/^Body clues/})).toBeVisible();
  await expect(frame.getByRole('button',{name:/^Overall feeling/})).toBeVisible();
  return frame;
}

/** Do not record a frame belonging to the previous edit. Prove that the
 * actual persisted setting and its derived live root output agree, then
 * measure the consumer. This does not write storage or inject styles. */
export async function expectAppearanceCommit(page:Page,key:AppearanceKey,value:string|number,channels:readonly string[]=[]){
 await expect.poll(async()=>{
   const raw=await page.evaluate(key=>localStorage.getItem(key),THEME_KEY);
   if(!raw)return false;
   const theme=JSON.parse(raw) as ThemeState;
   if(theme.options[key]!==value)return false;
   const css=themeCssValues(theme),attrs=appearanceAttributes(theme.options);
   return page.locator('html').evaluate((root,expected)=>{
      const computed=getComputedStyle(root);
      // Custom properties containing var() are resolved in computed style,
      // so compare the actual declaration as well as its computed presence.
      return expected.every(([name,expectedValue])=>name.startsWith('data-')?root.getAttribute(name)===expectedValue:
        expectedValue!=='' && root.style.getPropertyValue(name).trim()===expectedValue.trim() && computed.getPropertyValue(name).trim()!=='');
   },channels.map(channel=>[channel,channel.startsWith('data-')?attrs[channel]??'':css[channel]??''] as [string,string]));
 },{timeout:10000,message:'Accepted '+key+'='+value+' must reach persisted state and live material tokens'}).toBe(true);
}
