import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1240, height: 750 } });
const errors = [], remote = [];
page.on('pageerror', e => errors.push(e.message));
page.on('request', r => { if (/^https?:/.test(r.url())) remote.push(r.url()); });
try {
  await page.goto(new URL('./layout-studie.html', import.meta.url).href);
  for (const width of [367,320]) {
    await page.locator(`[data-width="${width}"]`).click();
    const a2=page.locator('.tiles');
    await page.getByRole('button',{name:'Sensor fehlt',exact:true}).click();
    assert.match(await a2.locator('[data-device="PV Victron"]').innerText(),/n\.V\./);
    await page.getByRole('button',{name:'Geräte nicht konfiguriert',exact:true}).click();
    assert.equal(await page.locator('[data-device="PV Victron"],[data-device="Speicher I"],[data-device="Speicher II"]').count(),0);
    assert.equal(await a2.locator('.wires .bat,[data-device="Pool"]').count(),0);
    assert.doesNotMatch(await a2.innerText(),/n\.V\./);
    assert.match(await a2.locator('[data-device="PV Kostal"]').innerText(),/0 W/);
    assert.ok(await a2.evaluate(c=>{const x=n=>{const r=c.querySelector(`[data-device="${n}"] .ring`).getBoundingClientRect();return r.left+r.width/2;};return Math.abs(x('PV Kostal')-x('Haus'))<0.05;}));
    await page.getByRole('button',{name:'Speicher ohne Ladestand-Sensor',exact:true}).click();
    assert.equal(await a2.locator('.wires .solar,.node.solar').count(),0);
    const battery=a2.locator('[data-device="Speicher I"]');
    assert.match(await battery.innerText(),/0 W/);
    assert.doesNotMatch(await battery.innerText(),/n\.V\.|%/);
  }
  for (const [view,w] of [[1240,367],[700,367],[350,320],[320,320]]) {
    await page.setViewportSize({width:view,height:750});
    await page.locator(`[data-width="${w}"]`).click();
    for (const state of ['day','night','mixed','missing','unconfigured','no-soc']) {
      const sparse=state==='unconfigured'||state==='no-soc';
      await page.locator(`[data-state="${state}"]`).click();
      const measurements = await page.locator('.mock').evaluateAll(cards => cards.map(c => {
        const r = c.getBoundingClientRect();
        const nodes = [...c.querySelectorAll('.node')].map(e=>e.getBoundingClientRect());
        const overlaps = nodes.some((a,i)=>nodes.slice(i+1).some(b=>Math.min(a.right,b.right)-Math.max(a.left,b.left) > 0.1 && Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top) > 0.1));
        const house=c.querySelector('[data-device="Haus"] .ring')?.getBoundingClientRect();
        const ports=house&&{solar:[house.left+house.width/2,house.top,0,-1],bat:[house.left+house.width/2,house.bottom,0,1],grid:[house.left,house.top+house.height/2,-1,0],heat:[house.right,house.top+house.height/2,1,0]};
        const centered=!ports||Object.entries(ports).every(([k,[x,y,dx,dy]])=>{
          const path=c.querySelector(`.wires path.${k}`);return !path||[0,2].every(n=>{const p=path.getPointAtLength(n);return Math.hypot(p.x+r.left-x-dx*n,p.y+r.top-y-dy*n)<0.05;});
        });
        return {
          w:r.width, h:r.height, overlaps, centered,
          overflow:[...c.querySelectorAll('[data-device], .extra, .val, .label')].flatMap(e=>{ const x=e.getBoundingClientRect();return x.left>=r.left-.1&&x.right<=r.right+.1&&x.top>=r.top-.1&&x.bottom<=r.bottom+.1&&e.scrollWidth<=e.clientWidth+1?[]:[[e.innerText,e.className,e.scrollWidth,e.clientWidth,x.left-r.left,x.right-r.right]]; }),
          devices:[...c.querySelectorAll('[data-device]')].slice(0, c.classList.contains('rings')?9:4).map(e=>[e.dataset.device,e.innerText]),
        };
      }));
      assert.deepEqual(measurements.map(m=>m.h),[366,sparse?244:326,342,292]);
      for(const m of measurements){
        assert.ok(!m.overflow.length&&!m.overlaps&&m.centered&&m.w<=w, JSON.stringify({view,w,state,m}));
        if(sparse)continue;
        const devices=Object.fromEntries(m.devices);
        assert.match(devices['PV Kostal'],state==='night'?/0 W/:state==='mixed'?/2,8 kW/:/1,7 kW/);
        assert.match(devices['PV Victron'],state==='night'?/0 W/:state==='mixed'?/1,24 kW/:state==='missing'?/n\.V\./:/673 W/);
        assert.match(devices['Speicher I'],state==='night'?/42 %/:state==='mixed'?/66 %/:/16 %/);
        assert.match(devices['Speicher II'],state==='night'?/27 %/:state==='mixed'?/28 %/:state==='missing'?/n\.V\./:/10 %/);
        if(state==='mixed'){assert.match(devices['Speicher I'],/↓ 1,05 kW/);assert.match(devices['Speicher II'],/↑ 170 W/);}
      }
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth));
    }
    console.log(`Viewport ${view}px, Karten bis ${w}px, 4 Varianten × 6 Zustände, alle Hausanschlüsse mittig: OK`);
  }
  assert.deepEqual(errors,[]);
  assert.deepEqual(remote,[]);
  await page.setViewportSize({width:1240,height:750});
  await page.locator('[data-width="367"]').click();
  await page.locator('[data-state="day"]').click();
  const artifacts=new URL('../artifacts/',import.meta.url);
  await mkdir(artifacts,{recursive:true});
  const screenshot=fileURLToPath(new URL('stromfluss-layout-studie.png',artifacts));
  await page.screenshot({path:screenshot});
  console.log(screenshot);
  await page.getByRole('button',{name:'Geräte nicht konfiguriert',exact:true}).click();
  await page.locator('.tiles').screenshot({path:fileURLToPath(new URL('a2-optionale-geraete.png',artifacts))});
} finally { await browser.close(); }
