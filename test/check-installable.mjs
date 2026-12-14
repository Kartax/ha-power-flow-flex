import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { parse } from 'yaml';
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
  // Lovelace supplies its own public layout property to cards in a dashboard.
  card.layout='sections';
  card.style.width='367px';document.body.append(card);window.card=card;
  window.full={home:'sensor.home',home_supply_border:false,grid:'sensor.grid',solar:[{name:'East PV',power:'sensor.pv'},{name:'West PV',power:'sensor.west'}],batteries:[{name:'Battery 1',power:'sensor.bat',soc:'sensor.soc'},{name:'Battery 2',power:'sensor.bat2'}],devices:[{name:'EV <charger>',power:'sensor.ev',icon:'mdi:car-electric'},{name:'Heat pump',power:'sensor.heat'},{name:'Pool',power:'sensor.pool'}]};
  const sensor=(state,unit='W')=>({state:String(state),attributes:{unit_of_measurement:unit}});
  window.data={language:'en',states:{'sensor.home':sensor(4300),'sensor.grid':sensor(-420),'sensor.pv':sensor(1.7,'kW'),'sensor.bat':sensor(-650),'sensor.soc':sensor(75,'%'),'sensor.bat2':sensor(120),'sensor.ev':sensor(-100),'sensor.heat':sensor(1200),'sensor.pool':sensor(0)}};
  card.setConfig(full);card.hass=data;
 });
 const card=page.locator('ha-power-flow-flex');const node=(name)=>card.locator('.node').filter({has:page.getByText(name,{exact:true})});
 assert.match(await node('East PV').innerText(),/1\.7 kW/);
 assert.match(await node('West PV').innerText(),/N\/A/);
 assert.match(await node('Battery 1').innerText(),/75\s*%[\s\S]*↓ 650 W/);
 const batteryIcon=name=>node(name).locator('ha-icon').getAttribute('icon');
 assert.equal(await batteryIcon('Battery 1'),'mdi:battery-70');
 assert.equal(await batteryIcon('Battery 2'),'mdi:battery','A battery without SoC uses the standard icon');
 for(const [state,icon,text] of [
  ['0','mdi:battery-outline',/0\s*%/],
  ['11','mdi:battery-10',/11\s*%/],
  ['100','mdi:battery',/100\s*%/],
  ['unavailable','mdi:battery-unknown',/N\/A/],
  ['101','mdi:battery-unknown',/N\/A/],
 ]){
  await page.evaluate(state=>window.card.hass={...window.data,states:{...window.data.states,'sensor.soc':{...window.data.states['sensor.soc'],state}}},state);
  assert.equal(await batteryIcon('Battery 1'),icon,`Icon for SoC ${state}`);
  assert.match(await node('Battery 1').innerText(),text);
  assert.equal(await batteryIcon('Battery 2'),'mdi:battery');
 }
 await page.evaluate(()=>window.card.setConfig({...window.full,batteries:[{...window.full.batteries[0],icon:'mdi:battery-heart'},window.full.batteries[1]]}));
 assert.equal(await batteryIcon('Battery 1'),'mdi:battery-heart','An explicit icon takes precedence');
 await page.evaluate(()=>{window.card.setConfig(window.full);window.card.hass=window.data;});
 assert.match(await node('Battery 2').innerText(),/↑ 120 W/);
 assert.doesNotMatch(await node('Battery 2').innerText(),/N\/A|%/);
 assert.match(await node('EV <charger>').innerText(),/↑ 100 W/);
 assert.match(await node('Pool').innerText(),/0 W/);
 const core=card.locator('.home,.grid');
 await page.evaluate(()=>window.card.setConfig({...window.full,home_name:'  Building  ',grid_name:'Meter'}));
 assert.deepEqual(await core.locator('.label').allTextContents(),['Building','Meter']);
 const namedCoreHeights=await core.evaluateAll(tiles=>tiles.map(tile=>tile.offsetHeight));
 for(const yaml of ['home_name:\ngrid_name: null','home_name: null\ngrid_name:','{}']){
  await page.evaluate(names=>window.card.setConfig({...window.full,...names}),parse(yaml));
  assert.equal(await core.locator('.label').count(),0,`No default labels for ${JSON.stringify(yaml)}`);
 }
 await page.evaluate(()=>window.card.setConfig({...window.full,home_name:'',grid_name:'   '}));
 assert.equal(await core.locator('.label').count(),0,'Blank names hide the labels');
 assert.equal(await core.locator('.power').count(),2);
 const compactCoreHeights=await core.evaluateAll(tiles=>tiles.map(tile=>tile.offsetHeight));
 assert.ok(compactCoreHeights.every((height,i)=>height<namedCoreHeights[i]),'Hidden names reduce both tile heights');
 await page.evaluate(()=>{
  window.full={...window.full,home_name:'Home',grid_name:'Grid'};
  window.card.setConfig(window.full);
 });
 assert.match(await node('Grid').innerText(),/420 W/);
 const gridDirection=()=>card.locator('circle[data-entity="sensor.grid"] animateMotion').getAttribute('path');
 const exportPath=await gridDirection();
 await page.evaluate(()=>window.card.hass={...window.data,states:{...window.data.states,'sensor.grid':{...window.data.states['sensor.grid'],state:'420'}}});
 assert.deepEqual(await core.locator('.label').allTextContents(),['Home','Grid'],'Import and export have the same configured label');
 assert.notEqual(await gridDirection(),exportPath,'The animation still reverses with grid power');
 await page.evaluate(()=>window.card.hass=window.data);
 const namedPvHeight=(await node('East PV').boundingBox()).height;
 await page.evaluate(()=>{
  window.card.setConfig({...window.full,solar:['sensor.pv',{power:'sensor.west',name:'   '}]});
  window.card.hass={...window.data,states:{...window.data.states,'sensor.pv':{...window.data.states['sensor.pv'],attributes:{unit_of_measurement:'W',friendly_name:'Friendly PV'}}}};
 });
 assert.equal(await card.locator('.solar .label').count(),0,'Omitted and blank names render no label, even with a friendly name');
 assert.equal(await card.locator('.solar .power').count(),2);
 assert.ok((await card.locator('.solar .node').first().boundingBox()).height<namedPvHeight,'An unnamed row takes less vertical space');
 await page.evaluate(()=>{window.card.setConfig(window.full);window.card.hass=window.data;});
 const homeTone=await card.locator('.home').evaluate(el=>{
  const {borderTopColor,color}=getComputedStyle(el);return {borderTopColor,color};
 });
 assert.notEqual(homeTone.borderTopColor,homeTone.color,'Default home border is more muted than the text');
 const colors=locator=>locator.evaluate(el=>{
  const {backgroundColor,borderTopColor,color}=getComputedStyle(el);
  return {backgroundColor,borderTopColor,color};
 });
 const plain={pv:await colors(node('East PV')),bat:await colors(node('Battery 1')),pool:await colors(node('Pool')),home:await colors(node('Home')),grid:await colors(node('Grid'))};
 const trace=id=>card.locator(`path[data-entity="sensor.${id}"]`);
 const stroke=locator=>locator.evaluate(el=>getComputedStyle(el).stroke);
 const particle=id=>card.locator(`circle[data-entity="sensor.${id}"]`);
 await page.evaluate(()=>window.card.setConfig({...window.full,home_color_by_power:true,grid_color_by_power:true,
   solar:window.full.solar.map(p=>({...p,color_by_power:true})),
   batteries:[{...window.full.batteries[0],color_by_power:true},window.full.batteries[1],{name:'SoC only',soc:'sensor.soc',color_by_power:true}],
   devices:window.full.devices.map(p=>({...p,color_by_power:p.name==='Pool'}))}));
 const strong=await colors(node('East PV'));
 assert.equal(await trace('pv').count(),1,'Each entity needs its own visible line');
 assert.equal(await stroke(trace('pv')),strong.borderTopColor);
 assert.equal(await stroke(trace('west')),plain.pv.borderTopColor,'Unavailable power keeps its standard line');
 assert.notEqual(strong.backgroundColor,plain.pv.backgroundColor,'Enabled tiles tint their background');
 assert.equal(strong.borderTopColor,plain.pv.borderTopColor,'Full power uses the original border color');
 assert.equal(strong.color,plain.pv.color,'Text contrast is unchanged');
 for(const [name,key] of [['Battery 1','bat'],['Pool','pool'],['Home','home'],['Grid','grid']])assert.notEqual((await colors(node(name))).backgroundColor,plain[key].backgroundColor,name);
 assert.equal((await colors(node('SoC only'))).backgroundColor,plain.bat.backgroundColor);
 assert.deepEqual(await colors(node('West PV')),plain.pv,'Unavailable power keeps the normal tile style');
 for(const [state,unit] of [[-1,'kW'],[1000,'W']]){
  await page.evaluate(([state,unit])=>window.card.hass={...window.data,states:{...window.data.states,'sensor.pv':{state:String(state),attributes:{unit_of_measurement:unit}}}},[state,unit]);
  assert.deepEqual(await colors(node('East PV')),strong,'Sign and sensor unit do not change the intensity at equal wattage');
 }
 await page.evaluate(()=>window.card.hass={...window.data,states:{...window.data.states,'sensor.pv':{state:'10',attributes:{unit_of_measurement:'W'}}}});
 assert.notEqual((await colors(node('East PV'))).backgroundColor,strong.backgroundColor);
 assert.notEqual((await colors(node('East PV'))).borderTopColor,strong.borderTopColor);
 assert.equal(await stroke(trace('pv')),(await colors(node('East PV'))).borderTopColor,'The line dims with the tile');
 assert.equal(await stroke(trace('bat2')),(await colors(node('Battery 2'))).borderTopColor,'Opt-out keeps the line fully colored');
 assert.equal(await stroke(trace('grid')),(await colors(node('Grid'))).borderTopColor);
 assert.equal(await card.locator('path[data-flow="solar"]').last().getAttribute('data-entity'),'sensor.west','A dim branch does not cover the stronger shared stem');
 await page.evaluate(()=>{
  window.dotBeforeColor=window.card.shadowRoot.querySelector('circle[data-entity="sensor.pv"]');
  window.card.setConfig({...window.full,home_color:'#8b4290',grid_color:'tomato',
    solar:[{...window.full.solar[0],color:'#287bc1',color_by_power:true},{...window.full.solar[1],color:'not-a-color'}],
    batteries:[window.full.batteries[0],{...window.full.batteries[1],color:'rgb(130, 75, 190)',color_by_power:false}]});
 });
 assert.equal((await colors(node('Home'))).borderTopColor,'rgb(139, 66, 144)');
 assert.equal(await stroke(trace('grid')),'rgb(255, 99, 71)');
 assert.equal((await colors(node('Grid'))).borderTopColor,await stroke(trace('grid')));
 assert.equal(await stroke(trace('bat2')),'rgb(130, 75, 190)','Custom color also works without dimming');
 assert.equal(await stroke(trace('west')),plain.pv.borderTopColor,'Invalid color falls back to the usual theme color');
 assert.equal(await stroke(trace('pv')),(await colors(node('East PV'))).borderTopColor);
 assert.equal(await particle('pv').evaluate(el=>getComputedStyle(el).fill),'rgb(40, 123, 193)');
 assert.ok(await particle('pv').evaluate(el=>el===window.dotBeforeColor),'Changing color does not restart the animation');
 await page.evaluate(()=>{
  // Restart this flow later on the SVG timeline, as a live sensor update can do.
  window.card.shadowRoot.querySelector('svg.wires').setCurrentTime(1);
  window.card.setConfig(window.full);window.card.hass=window.data;
 });
 assert.deepEqual(await colors(node('East PV')),plain.pv);
 const flows=()=>card.evaluate(el=>{
   const root=el.shadowRoot, layout=root.querySelector('.layout').getBoundingClientRect();
   const center=n=>{const r=n.getBoundingClientRect();return {x:(r.left+r.right)/2-layout.left,y:(r.top+r.bottom)/2-layout.top};};
   const home=center(root.querySelector('.home'));
   return Object.fromEntries([...root.querySelectorAll('circle[data-entity]')].map(dot=>{
     const motion=dot.querySelector('animateMotion');
     const path=document.createElementNS('http://www.w3.org/2000/svg','path');
     path.setAttribute('d',motion.getAttribute('path'));
     const length=path.getTotalLength(), distance=p=>Math.hypot(p.x-home.x,p.y-home.y);
     return [dot.getAttribute('data-entity'),{towardsHome:distance(path.getPointAtLength(0))>distance(path.getPointAtLength(length)),speed:length/parseFloat(motion.getAttribute('dur'))}];
   }));
 });
 const initial=await flows();
 assert.deepEqual(Object.keys(initial).sort(),['sensor.bat','sensor.bat2','sensor.ev','sensor.grid','sensor.heat','sensor.pv'],'Only available nonzero powers should animate');
 for(const [id,towards] of Object.entries({'sensor.pv':true,'sensor.bat':false,'sensor.bat2':true,'sensor.grid':false,'sensor.ev':true,'sensor.heat':false}))assert.equal(initial[id].towardsHome,towards,id);
 assert.ok(initial['sensor.pv'].speed>initial['sensor.bat'].speed&&initial['sensor.bat'].speed>initial['sensor.bat2'].speed);
 const movement=await card.evaluate(el=>{
   const svg=el.shadowRoot.querySelector('svg.wires'), dot=svg.querySelector('circle[data-entity="sensor.pv"]');
   const motion=dot.querySelector('animateMotion');
   svg.pauseAnimations();
   const start=motion.getStartTime(), duration=motion.getSimpleDuration();
   svg.setCurrentTime(start+duration*0.2);const first=dot.getCTM();
   svg.setCurrentTime(start+duration*0.5);const next=dot.getCTM();svg.unpauseAnimations();
   return Math.hypot(first.e-next.e,first.f-next.f);
 });
 assert.ok(movement>1,'The SVG dot must actually move');
 for(const group of ['solar','batteries','devices']){
  assert.ok(await card.locator(`path[data-flow="${group}"][d*="Q"]`).count()>0,'Curved routes are the default');
  assert.ok(await card.locator(`circle[data-flow="${group}"] animateMotion[path*="Q"]`).count()>0,'Animation follows the curved route');
 }
 await page.emulateMedia({reducedMotion:'reduce'});
 assert.equal(await card.locator('circle[data-entity="sensor.pv"]').isVisible(),false);
 await page.emulateMedia({reducedMotion:'no-preference'});
 await page.evaluate(()=>{
   const ev={...window.data.states['sensor.ev'],state:'2400'};
   window.originalPvDot=window.card.shadowRoot.querySelector('circle[data-entity="sensor.pv"]');
   window.card.hass={...window.data,states:{...window.data.states,'sensor.ev':ev}};
 });
 const changed=await flows();
 assert.equal(changed['sensor.ev'].towardsHome,false);
 assert.ok(changed['sensor.ev'].speed>initial['sensor.ev'].speed);
 assert.ok(await page.evaluate(()=>window.originalPvDot===window.card.shadowRoot.querySelector('circle[data-entity="sensor.pv"]')),'Unrelated sensor updates should not restart an unchanged flow');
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
 assert.equal(await card.locator('circle[data-entity="sensor.pv"]').count(),0);
 await page.evaluate(()=>{window.card.setConfig({home:'sensor.home',solar:[window.full.solar[0]]});window.card.hass={...window.data,language:'de'};});
 assert.equal(await card.locator('.node').count(),2);
 assert.match(await node('East PV').innerText(),/1,7 kW/);
 assert.equal(await card.locator('path[data-flow]:not([data-flow="solar"])').count(),0);
 const centered=await card.evaluate(el=>{const mid=s=>{const b=el.shadowRoot.querySelector(s).getBoundingClientRect();return(b.left+b.right)/2;};return Math.abs(mid('.solar .node')-mid('.home'))<0.1;});
 assert.ok(centered);
 await page.evaluate(()=>{window.card.setConfig(window.full);});
 assert.match(await node('West PV').innerText(),/n\.V\./);
 await page.evaluate(()=>window.card.setConfig({...window.full,animate:false}));
 assert.equal(await card.locator('circle[data-entity]').count(),0);
 assert.equal(await card.locator('path[data-flow]').count(),8,'Disabling motion must keep all connection lines');
 assert.ok(await card.locator('path[data-flow="devices"][d*="Q"]').count()>0);
 for(const width of [480,367,320]){
  for(const count of [3,4,5,9]){
   const rows=await card.evaluate((el,{width,count})=>{
    el.style.width=`${width}px`;
    const config={...window.full}, states={...window.data.states};
    for(const group of ['solar','batteries'])config[group]=Array.from({length:count},(_,i)=>{
     const power=`sensor.${group}_${i}`,soc=`sensor.${group}_${i}_soc`;
     states[power]={state:String(i%2&&group==='batteries'?-600:850),attributes:{unit_of_measurement:'W'}};
     states[soc]={state:'52',attributes:{unit_of_measurement:'%'}};
     return {name:`${group==='solar'?'Photovoltaik':'Speicher'} ${i+1}`,power,...(group==='batteries'?{soc}:{})};
    });
    el.setConfig(config);el.hass={...window.data,states};
    const root=el.shadowRoot, layout=root.querySelector('.layout').getBoundingClientRect();
    const obstacles=[...root.querySelectorAll('.node')].map(node=>node.getBoundingClientRect());
    const midpoint=r=>(r.left+r.right)/2;
    return ['solar','batteries'].map(group=>{
     const bounds=[...root.querySelectorAll(`.${group} .node`)].map(node=>node.getBoundingClientRect());
     const groups=Map.groupBy(bounds,r=>r.top);
     const motions=[...root.querySelectorAll(`circle[data-flow="${group}"] animateMotion`)];
     const traces=[...root.querySelectorAll(`path[data-flow="${group}"]`),...motions.map(motion=>{
      const path=document.createElementNS('http://www.w3.org/2000/svg','path');
      path.setAttribute('d',motion.getAttribute('path'));
      return path;
     })];
     const intersects=traces.some(path=>{
      for(let d=0;d<path.getTotalLength();d+=1){
       const p=path.getPointAtLength(d),x=p.x+layout.left,y=p.y+layout.top;
       if(obstacles.some(b=>x>b.left+1&&x<b.right-1&&y>b.top+1&&y<b.bottom-1))return true;
      }
      return false;
     });
     return {widths:[...groups.values()].map(row=>row.length),centered:[...groups.values()].every(row=>Math.abs(midpoint({left:row[0].left,right:row.at(-1).right})-midpoint(layout))<1),overflow:[...root.querySelectorAll(`.${group} .node`)].some(n=>n.scrollWidth>n.clientWidth),intersects,motions:motions.length};
    });
   },{width,count});
   const widths=Array.from({length:Math.ceil(count/4)},(_,i)=>Math.min(4,count-i*4));
   for(const row of rows){
    assert.deepEqual(row.widths,widths,`${count} devices at ${width}px`);
    assert.ok(row.centered&&!row.overflow&&!row.intersects&&row.motions===count,JSON.stringify(row));
   }
   if(width===367&&count===4&&process.env.FLOW_LAYOUT_SCREENSHOT)await card.screenshot({path:process.env.FLOW_LAYOUT_SCREENSHOT});
  }
 }
 const ring=card.locator('.home .supply-border rect');
 const shares=()=>ring.evaluateAll(segments=>segments.map(r=>[r.dataset.entity,Number(r.getAttribute('stroke-dasharray').split(' ')[0]),getComputedStyle(r).stroke]));
 await page.evaluate(()=>{
  const {home_supply_border,...config}=window.full;
  config.solar=[{...config.solar[0],color:'#287bc1'}];
  window.supplyConfig=config;
  window.setSupply=(grid,pv,bat,ev)=>{
   const state=(value,unit='W')=>({state:String(value),attributes:{unit_of_measurement:unit}});
   window.card.hass={...window.data,states:{...window.data.states,'sensor.grid':state(grid),'sensor.pv':state(pv,'kW'),'sensor.bat':state(bat),'sensor.bat2':state(-100),'sensor.ev':state(ev)}};
  };
  window.card.setConfig(config);window.setSupply(1000,0.5,500,0);
 });
 assert.deepEqual(await shares(),[['sensor.grid',50,'rgb(202, 101, 95)'],['sensor.pv',25,'rgb(40, 123, 193)'],['sensor.bat',25,'rgb(63, 159, 86)']]);
 const house=card.locator('.home'),houseBefore=await house.boundingBox();
 await page.evaluate(()=>window.card.setConfig({...window.supplyConfig,home_supply_border:false}));
 assert.equal(await ring.count(),0);
 assert.deepEqual(await house.boundingBox(),houseBefore,'Switching off does not change the layout');
 assert.notEqual((await colors(house)).borderTopColor,'rgba(0, 0, 0, 0)');
 await page.evaluate(()=>{window.card.setConfig({...window.supplyConfig,home_color:'#8b4290'});window.setSupply(-100,0,-300,900);});
 assert.equal(await ring.count(),0);
 assert.equal((await colors(house)).borderTopColor,'rgb(139, 66, 144)','No incoming power preserves the configured home color');
 await page.evaluate(()=>window.setSupply('unavailable',0.5,-300,-500));
 assert.deepEqual((await shares()).map(item=>item.slice(0,2)),[['sensor.pv',50],['sensor.ev',50]]);
 await page.evaluate(()=>window.setSupply(-100,0.5,-300,0));
 assert.deepEqual((await shares()).map(item=>item.slice(0,2)),[['sensor.pv',100]]);
 assert.deepEqual(errors,[]);
 console.log('Installable dashboard module: sensor states, live updates, layout, and house anchors verified.');
} finally {await browser.close();}
