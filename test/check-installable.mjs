import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';
const repo = new URL('../', import.meta.url);
const manifest = JSON.parse(await readFile(new URL('hacs.json',repo),'utf8').catch(()=>'{"filename":"ha-power-flow-flex.js"}'));
const module = await readFile(new URL(manifest.filename,repo),'utf8').catch(()=>null);
assert.ok(module,'Marketplace needs an installable JavaScript module');
const browser=await chromium.launch();
try {
 const page=await browser.newPage({viewport:{width:520,height:700}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('about:blank');
 await page.addScriptTag({type:'module',content:module});
 await page.evaluate(async()=>{
  await customElements.whenDefined('ha-power-flow-flex');
  const card=document.createElement('ha-power-flow-flex');
  card.style.width='367px';document.body.append(card);window.card=card;
  window.full={home:'sensor.home',grid:'sensor.grid',solar:[{name:'East PV',power:'sensor.pv'},{name:'West PV',power:'sensor.west'}],batteries:[{name:'Battery 1',power:'sensor.bat',soc:'sensor.soc'},{name:'Battery 2',power:'sensor.bat2'}],devices:[{name:'EV <charger>',power:'sensor.ev',icon:'mdi:car-electric'},{name:'Heat pump',power:'sensor.heat'},{name:'Pool',power:'sensor.pool'}]};
  const sensor=(state,unit='W')=>({state:String(state),attributes:{unit_of_measurement:unit}});
  window.data={language:'en',states:{'sensor.home':sensor(4300),'sensor.grid':sensor(-420),'sensor.pv':sensor(1.7,'kW'),'sensor.bat':sensor(-650),'sensor.soc':sensor(75,'%'),'sensor.bat2':sensor(120),'sensor.ev':sensor(-100),'sensor.heat':sensor(1200),'sensor.pool':sensor(0)}};
  card.setConfig(full);card.hass=data;
 });
 const card=page.locator('ha-power-flow-flex');const node=(name)=>card.locator('.node').filter({has:page.getByText(name,{exact:true})});
 assert.match(await node('East PV').innerText(),/1\.7 kW/);
 assert.match(await node('West PV').innerText(),/N\/A/);
 assert.match(await node('Battery 1').innerText(),/75\s*%[\s\S]*↓ 650 W/);
 assert.match(await node('Battery 2').innerText(),/↑ 120 W/);
 assert.doesNotMatch(await node('Battery 2').innerText(),/N\/A|%/);
 assert.match(await node('EV <charger>').innerText(),/↑ 100 W/);
 assert.match(await node('Pool').innerText(),/0 W/);
 assert.match(await node('Grid export').innerText(),/420 W/);
 for(const width of [367,320]){
  await page.evaluate(w=>{window.card.style.width=`${w}px`;},width);
  await page.waitForFunction(()=>{
    const root=window.card.shadowRoot, box=root.querySelector('.layout').getBoundingClientRect(), h=root.querySelector('.home').getBoundingClientRect();
    const ports={solar:[(h.left+h.right)/2,h.top],batteries:[(h.left+h.right)/2,h.bottom],grid:[h.left,(h.top+h.bottom)/2],devices:[h.right,(h.top+h.bottom)/2]};
    return Object.entries(ports).every(([k,[x,y]])=>{const p=root.querySelector(`path[data-flow="${k}"]`)?.getPointAtLength(0);return p&&Math.hypot(p.x+box.left-x,p.y+box.top-y)<0.1;});
  });
  const bounds=await card.evaluate(el=>({width:el.offsetWidth,height:el.offsetHeight,overflow:[...el.shadowRoot.querySelectorAll('.node')].some(n=>n.scrollWidth>n.clientWidth)}));
  assert.equal(bounds.width,width);assert.ok(bounds.height<=374&&!bounds.overflow,JSON.stringify(bounds));
 }
 await page.evaluate(()=>{window.card.hass={...window.data,states:{...window.data.states,'sensor.pv':{...window.data.states['sensor.pv'],state:'0'}}};});
 assert.match(await node('East PV').innerText(),/0 W/);
 await page.evaluate(()=>{window.card.setConfig({home:'sensor.home',solar:[window.full.solar[0]]});window.card.hass={...window.data,language:'de'};});
 assert.equal(await card.locator('.node').count(),2);
 assert.match(await node('East PV').innerText(),/1,7 kW/);
 assert.equal(await card.locator('path[data-flow]:not([data-flow="solar"])').count(),0);
 const centered=await card.evaluate(el=>{const mid=s=>{const b=el.shadowRoot.querySelector(s).getBoundingClientRect();return(b.left+b.right)/2;};return Math.abs(mid('.solar .node')-mid('.home'))<0.1;});
 assert.ok(centered);
 await page.evaluate(()=>{window.card.setConfig(window.full);});
 assert.match(await node('West PV').innerText(),/n\.V\./);
 assert.deepEqual(errors,[]);
 console.log('Installable dashboard module: sensor states, live updates, layout, and house anchors verified.');
} finally {await browser.close();}
