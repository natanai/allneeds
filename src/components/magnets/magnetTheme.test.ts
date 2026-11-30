import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

const magnetCss = readFileSync(new URL('./MagnetBoard.module.css', import.meta.url), 'utf8');

const sharedCss = readFileSync(new URL('../../ui/primitives.module.css', import.meta.url), 'utf8');

function ruleBody(selector: string, css = magnetCss) {
  const marker = `${selector} {`;
  // A scoped material selector must not be mistaken for the base rule.
  let selectorStart = -1;
  let offset = 0;
  for (const line of css.split('\n')) {
    if (line.trimStart().startsWith(marker)) {
      selectorStart = offset + line.length - line.trimStart().length;
      break;
    }
    offset += line.length + 1;
  }
  if (selectorStart < 0) return '';

  const bodyStart = selectorStart + marker.length;
  let depth = 1;
  for (let index = bodyStart; index < css.length; index += 1) {
    const character = css[index];
    if (character === '{') depth += 1;
    if (character !== '}') continue;
    depth -= 1;
    if (depth === 0) return css.slice(bodyStart, index);
  }
  return '';
}

describe('magnet theme styling', () => {
  it('uses the readable Customizer foreground for shared Need icon ink', () => {
    expect(ruleBody('.need::before')).toContain('background: currentColor;');
  });

  it('keeps the content-selection check slot stable and independent of fill colors', () => {
    const slot = ruleBody('.selectionMark', sharedCss);
    const magnet = ruleBody(".selectionMark[data-selection-variant='magnet']", sharedCss);
    const selected = ruleBody(".selectionMark[data-selected='true']", sharedCss);
    expect(slot).toMatch(/visibility:\s*hidden;/);
    expect(magnet).toMatch(/width:\s*1em;/);
    expect(magnet).toMatch(/flex-basis:\s*1em;/);
    expect(magnet).toMatch(/color:\s*var\(--text\);/);
    expect(selected.trim()).toMatch(/^visibility:\s*visible;$/);
    expect(magnetCss).not.toContain('.selectionCheck');
  });

  it('keeps navigation surfaces and corners connected to Customizer roles', () => {
    expect(ruleBody('.nav')).toContain('var(--radius-board)');
    expect(ruleBody('.nav .magnet')).toMatch(/border-radius:\s*[^;]*var\(--(?:radius|material|print)[\w-]*\)/);
    expect(ruleBody('.nav .magnet')).toMatch(/background(?:-color)?:\s*[^;]*var\(--[\w-]+\)/);
    expect(ruleBody('.nav .action')).toContain('var(--action)');
  });

  it('makes the current route obvious with one Customizer-owned extrusion and no geometry changes', () => {
    const activeRule = ruleBody('.nav .active');
    const activePickedUpRule = ruleBody(".nav .active[data-picked-up='true']");
    const desktopActiveRule = ruleBody('.nav .magnet.active');
    const geometryProperties = [
      'font-size',
      'font-weight',
      'letter-spacing',
      'line-height',
      'padding',
      'margin',
      'gap',
      'width',
      'height',
      'min-width',
      'min-height',
      'border-width',
      'transform',
      'translate',
      'scale',
    ];

    geometryProperties.forEach((property) => {
      expect(activeRule).not.toContain(`${property}:`);
      expect(desktopActiveRule).not.toContain(`${property}:`);
    });

    expect(activeRule).toMatch(/background(?:-color)?:\s*[^;]*var\(--selection\)/);
    expect(activeRule).toContain('filter: none;');
    expect(activeRule).toMatch(/box-shadow:\s*[^;]*var\(--(?:nav-active-depth|material-[\w-]+)\)/);
    expect(activeRule.match(/box-shadow:/g)).toHaveLength(1);
    expect(activeRule).not.toContain('background-image:');
    expect(activeRule).not.toContain('inset');
    expect(activeRule).not.toContain('drop-shadow(');
    expect(activeRule).not.toContain('text-shadow:');

    expect(activePickedUpRule).toMatch(/box-shadow:\s*[^;]*var\(--(?:nav-active-held-depth|material-[\w-]+)\)/);
    expect(activePickedUpRule.match(/box-shadow:/g)).toHaveLength(1);
    expect(activePickedUpRule).not.toContain('inset');

    expect(desktopActiveRule).toMatch(/box-shadow:\s*[^;]*var\(--(?:nav-active-depth|material-[\w-]+)\)/);
    expect(desktopActiveRule.match(/box-shadow:/g)).toHaveLength(1);
    expect(desktopActiveRule).not.toContain('inset');
    expect(desktopActiveRule).not.toContain('filter:');
  });
});
