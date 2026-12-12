const TAG = 'ha-power-flow-flex';
const SVG = 'http://www.w3.org/2000/svg';
const css = `
:host{display:block;color:var(--primary-text-color,#202124);font-family:var(--paper-font-body1_-_font-family,inherit)}
ha-card{display:block;background:var(--ha-card-background,var(--card-background-color,#fff));font-variant-numeric:tabular-nums}
h2{font-size:17px;font-weight:500;margin:0;padding:12px 12px 0}
.layout{--surface:var(--ha-card-background,var(--card-background-color,#fff));position:relative;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,2.4fr) minmax(0,1fr);gap:22px 10px;align-items:center;padding:12px 9px;min-width:0}
.wires{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;fill:none}.wires path{stroke:var(--tone);stroke-width:1.5;stroke-linecap:round}
.flow-dot{fill:var(--tone);stroke:var(--surface);stroke-width:1}
@media (prefers-reduced-motion: reduce){.flow-dot{display:none}}
.solar,[data-flow=solar]{--tone:var(--power-flow-flex-solar,#d39b35)}.batteries,[data-flow=batteries]{--tone:var(--power-flow-flex-battery,#3f9f56)}.grid,[data-flow=grid]{--tone:var(--power-flow-flex-grid,#ca655f)}.devices,[data-flow=devices]{--tone:var(--power-flow-flex-device,var(--primary-color,#4896b9))}
.cluster,.node{z-index:1;min-width:0}.cluster{display:grid;gap:6px;grid-template-columns:repeat(2,minmax(0,1fr));grid-column:2}.cluster:has(> :only-child){grid-template-columns:minmax(0,1fr);width:min(100%,104px);justify-self:center}.solar{grid-row:1}.batteries{grid-row:3}.grid{grid-row:2;grid-column:1}.home{grid-row:2;grid-column:2;width:min(100%,104px);justify-self:center;--tone:var(--primary-text-color,#202124)}.devices{grid-row:2;grid-column:3;display:grid;gap:5px;min-width:0;z-index:1}
.cluster.wide{display:flex;flex-wrap:wrap;justify-content:center;grid-column:1/-1;gap:12px 6px;padding-inline:8px}.cluster.wide>.node{flex:0 0 calc((100% - var(--column-gaps)) / var(--columns))}
.layout:not(:has(.solar)){grid-template-rows:0 auto auto;row-gap:0}.layout:not(:has(.batteries)){grid-template-rows:auto auto 0;row-gap:0}.layout:not(:has(.solar,.batteries)){grid-template-rows:0 auto 0}.layout:not(:has(.solar)) .batteries{margin-top:22px}.layout:not(:has(.batteries)) .solar{margin-bottom:22px}
.node{box-sizing:border-box;min-height:62px;border:1.5px solid var(--tone);background:var(--surface);border-radius:11px;padding:5px 3px;display:grid;align-content:center;justify-items:center;gap:2px;text-align:center;line-height:1.2}.home{border-width:2px}.devices .node{min-height:38px;border-radius:8px}.node ha-icon{--mdc-icon-size:15px;width:15px;height:15px}.label{font-size:11px;overflow-wrap:anywhere;max-width:100%}.power{font-size:12px;font-weight:650;max-width:100%;overflow-wrap:anywhere}.soc{font-size:10px;color:var(--secondary-text-color,#555)}.meta{display:flex;align-items:center;justify-content:center;gap:4px}.home .power{font-size:15px}
`;
const words = {
  en:{home:'Home',grid:'Grid',import:'Grid import',export:'Grid export',solar:'PV',battery:'Battery',device:'Device',unavailable:'N/A'},
  de:{home:'Haus',grid:'Netz',import:'Netzbezug',export:'Einspeisung',solar:'PV',battery:'Speicher',device:'Gerät',unavailable:'n.V.'},
};
function element(tag, className, text) {
  const el=document.createElement(tag);
  if(className)el.className=className;
  if(text!==undefined)el.textContent=text;
  return el;
}
function entityId(value,key) {
  if(typeof value!=='string'||!/^\w+\.\w+$/.test(value))throw new Error(`${key} must be a Home Assistant entity ID`);
  return value;
}
function normalize(raw) {
  if(!raw||typeof raw!=='object'||Array.isArray(raw))throw new Error('Provide a Power Flow Flex configuration');
  const out={};
  for(const key of ['home','grid'])if(raw[key]!==undefined)out[key]=entityId(raw[key],key);
  if(typeof raw.title==='string'&&raw.title.trim())out.title=raw.title.trim();
  if(raw.invert_grid===true)out.invertGrid=true;
  out.animate=raw.animate!==false;
  for(const group of ['solar','batteries','devices']) {
    const list=raw[group]??[];
    if(!Array.isArray(list))throw new Error(`${group} must be a list`);
    out[group]=list.map((value,i)=>{
      const item=typeof value==='string'?{power:value}:value;
      if(!item||typeof item!=='object'||Array.isArray(item))throw new Error(`Invalid ${group} entry ${i+1}`);
      const normalized={};
      if(typeof item.name==='string'&&item.name.trim())normalized.name=item.name.trim();
      if(typeof item.icon==='string'&&item.icon.trim())normalized.icon=item.icon.trim();
      if(item.power!==undefined)normalized.power=entityId(item.power,`${group}.power`);
      if(group==='batteries'&&item.soc!==undefined)normalized.soc=entityId(item.soc,`${group}.soc`);
      if(item.invert===true)normalized.invert=true;
      return normalized;
    }).filter(item=>item.power||item.soc);
  }
  return out;
}
function reading(hass,id,power=false,invert=false){
  if(!id)return undefined;
  const entity=hass?.states?.[id];
  if(entity?.state==null||String(entity.state).trim()==='')return null;
  const n=Number(entity.state);
  if(!Number.isFinite(n))return null;
  const unit=(entity.attributes?.unit_of_measurement??'').trim();
  const multiplier=power?({'':1,W:1,kW:1000,MW:1000000,mW:0.001})[unit]:1;
  if(typeof multiplier!=='number'||!Number.isFinite(n*multiplier))return null;
  return n*multiplier*(invert?-1:1);
}
const svgElement=(tag,attrs={})=>{
  const el=document.createElementNS(SVG,tag);
  for(const [key,value] of Object.entries(attrs))el.setAttribute(key,value);
  return el;
};
const pathFrom=points=>points.map(([x,y],i)=>`${i?'L':'M'}${x} ${y}`).join('');
const flowSpeed=watts=>Math.min(118,12+1.15*Math.sqrt(Math.abs(watts)));
const MAX_CLUSTER_COLUMNS=4;
class PowerFlowFlex extends HTMLElement {
  #layout;
  constructor(){
    super();this.attachShadow({mode:'open'});
    const style=element('style',null,css);
    this.frame=element('ha-card');this.shadowRoot.append(style,this.frame);
    this.#layout=element('div','layout');
    this.wire=svgElement('svg',{class:'wires','aria-hidden':'true'});
    this.lines=svgElement('g');this.particles=svgElement('g');this.dots=new Map();
    this.wire.append(this.lines,this.particles);this.#layout.append(this.wire);this.frame.append(this.#layout);
    this.powerByNode=new WeakMap();
    this.observer=new ResizeObserver(()=>this.draw());
  }
  connectedCallback(){this.render();}
  disconnectedCallback(){this.observer.disconnect();}
  setConfig(config){this.config=normalize(config);this.render();}
  set hass(hass){
    const previous=this.state;this.state=hass;
    if(!this.config||!previous||previous.locale?.language!==hass?.locale?.language||previous.language!==hass?.language){this.render();return;}
    const {home,grid,solar,batteries,devices}=this.config;
    const ids=[home,grid,...[...solar,...batteries,...devices].flatMap(({power,soc})=>[power,soc])].filter(Boolean);
    if(ids.some(id=>previous.states?.[id]!==hass?.states?.[id]))this.render();
  }
  getCardSize(){return 4;}
  getGridOptions(){return {columns:12,min_columns:9,rows:'auto'};}
  static getStubConfig(){return {home:'sensor.home_power'};}
  render(){
    if(!this.isConnected||!this.config)return;
    const c=this.config,hass=this.state;
    const lang=hass?.locale?.language??hass?.language??'en';const t=lang.startsWith('de')?words.de:words.en;
    let nf;try{nf=new Intl.NumberFormat(lang,{maximumFractionDigits:2});}catch{nf=new Intl.NumberFormat('en',{maximumFractionDigits:2});}
    const label=(n,unit)=>n===undefined?undefined:n===null?t.unavailable:unit==='W'&&Math.abs(n)>=1000?`${nf.format(Math.abs(n)/1000)} kW`:`${nf.format(Math.abs(n))} ${unit}`;
    const signed=(n,g)=>{const s=label(n,'W');return n&&Number.isFinite(n)?`${(g==='devices'?-n:n)>0?'↑':'↓'} ${s}`:s;};
    const nodes=[];
    const node=(name,kind,power,soc,icon)=>{
      const el=element('div',['node',kind].filter(Boolean).join(' '));el.append(element('span','label',name));
      if(icon||soc!==undefined){const meta=element('span','meta');if(icon){const ico=element('ha-icon');ico.setAttribute('icon',icon);ico.setAttribute('aria-hidden','true');meta.append(ico);}if(soc!==undefined)meta.append(element('span','soc',soc));el.append(meta);}
      if(power!==undefined)el.append(element('span','power',power));
      return el;
    };
    nodes.push(node(t.home,'home',label(reading(hass,c.home,true),'W'),undefined,'mdi:home'));
    if(c.grid){
      const watts=reading(hass,c.grid,true,c.invertGrid);
      const grid=node(watts>0?t.import:watts<0?t.export:t.grid,'grid',label(watts,'W'),undefined,'mdi:transmission-tower');
      this.powerByNode.set(grid,{watts,id:c.grid});nodes.push(grid);
    }
    for(const [group,word,icon] of [['solar','solar','mdi:solar-power'],['batteries','battery','mdi:battery'],['devices','device',null]]){
      if(!c[group].length)continue;
      const stack=element('div',group==='devices'?group:`cluster ${group}`);
      if(group!=='devices'&&c[group].length>2){
        const columns=Math.min(c[group].length,MAX_CLUSTER_COLUMNS);
        stack.classList.add('wide');
        stack.style.setProperty('--columns',columns);
        stack.style.setProperty('--column-gaps',`${(columns-1)*6}px`);
      }
      for(const [i,d] of c[group].entries()){
        const name=d.name??hass?.states?.[d.power??d.soc]?.attributes?.friendly_name??`${t[word]} ${i+1}`;
        const value=reading(hass,d.power,true,d.invert);
        const item=node(name,null,group==='solar'?label(value,'W'):signed(value,group),label(reading(hass,d.soc),'%'),d.icon??icon);
        this.powerByNode.set(item,{watts:value,id:d.power});stack.append(item);
      }
      nodes.push(stack);
    }
    this.frame.querySelector('h2')?.remove();
    if(c.title)this.frame.prepend(element('h2',null,c.title));
    // Keep the SVG connected so updates to a sibling sensor do not restart its motion.
    for(const node of [...this.#layout.children].slice(1))node.remove();
    this.#layout.append(...nodes);this.observer.observe(this.#layout);this.draw();
  }
  draw(){
    const homeNode=this.#layout.querySelector('.home');
    if(!homeNode||!this.#layout.clientWidth)return;
    const base=this.#layout.getBoundingClientRect();
    const rect=el=>{const b=el.getBoundingClientRect(),l=b.left-base.left,t=b.top-base.top;return {l,t,r:l+b.width,b:t+b.height,x:l+b.width/2,y:t+b.height/2};};
    const home=rect(homeNode);
    const paths=[],active=new Set();
    const add=(name,d)=>paths.push(svgElement('path',{'data-flow':name,d}));
    const branch=(group,index,node,points)=>{
      const {id,watts}=this.powerByNode.get(node)??{};
      if(!this.config.animate||!Number.isFinite(watts)||watts===0)return;
      const length=points.slice(1).reduce((sum,[x,y],i)=>sum+Math.hypot(x-points[i][0],y-points[i][1]),0);
      if(length<1)return;
      const towardHome=group==='solar'||(group==='devices'?watts<0:watts>0);
      const path=pathFrom(towardHome?[...points].reverse():points);
      const dur=`${length/flowSpeed(watts)}s`;
      const key=`${group}:${index}:${id}`;
      const previous=this.dots.get(key);
      active.add(key);
      if(previous?.path===path&&previous.dur===dur)return;
      const dot=svgElement('circle',{r:3,class:'flow-dot','data-flow':group,'data-entity':id});
      const motion=svgElement('animateMotion',{path,dur,calcMode:'paced',repeatCount:'indefinite',begin:'indefinite'});
      dot.append(motion);previous?.dot.remove();this.particles.append(dot);motion.beginElement();
      this.dots.set(key,{path,dur,dot});
    };
    for(const [group,below] of [['solar',false],['batteries',true]]){
      const nodes=[...this.#layout.querySelectorAll(`.${group} .node`)];if(!nodes.length)continue;
      const boxes=nodes.map(rect);
      const start=below?home.b:home.t,origin=[home.x,start];
      const rows=[];
      for(const [i,box] of boxes.entries()){
        if(!rows.length||Math.abs(rows.at(-1)[0].box.t-box.t)>0.5)rows.push([]);
        rows.at(-1).push({box,node:nodes[i],i});
      }
      if(!below)rows.reverse();
      // Route extra rows via a side corridor so lines and moving dots never run through other boxes.
      const corridor=Math.min(...boxes.map(n=>n.l))-5;
      const edge=below?'t':'b',farEdge=below?'b':'t';
      const middle=[...this.#layout.querySelectorAll('.home,.grid,.devices')].map(rect);
      let previous=below?Math.max(...middle.map(n=>n.b)):Math.min(...middle.map(n=>n.t));
      const buses=rows.map(row=>{
        const y=(previous+row[0].box[edge])/2;
        previous=row[0].box[farEdge];return y;
      });
      const hub=[home.x,buses[0]];
      let d=pathFrom([origin,hub]);
      if(rows.length>1)d+=pathFrom([hub,[corridor,buses[0]],[corridor,buses.at(-1)]]);
      for(const [rowIndex,row] of rows.entries()){
        const bus=buses[rowIndex],entry=rowIndex===0?home.x:corridor;
        const xs=[entry,...row.map(({box})=>box.x)];
        d+=pathFrom([[Math.min(...xs),bus],[Math.max(...xs),bus]]);
        for(const {box,node,i} of row){
          const end=[[box.x,bus],[box.x,box[edge]]];
          d+=pathFrom(end);
          const approach=rowIndex===0?[hub]:[hub,[corridor,buses[0]],[corridor,bus]];
          branch(group,i,node,[origin,...approach,...end]);
        }
      }
      add(group,d);
    }
    const grid=this.#layout.querySelector('.grid');
    if(grid){const points=[[home.l,home.y],[rect(grid).r,home.y]];add('grid',pathFrom(points));branch('grid',0,grid,points);}
    const devices=[...this.#layout.querySelectorAll('.devices .node')];
    if(devices.length){
      const bus=(home.r+rect(devices[0]).l)/2,origin=[home.r,home.y],hub=[bus,home.y];
      const legs=devices.map(node=>{const n=rect(node);return [hub,[bus,n.y],[n.l,n.y]];});
      add('devices',pathFrom([origin,hub])+legs.map(pathFrom).join(''));
      devices.forEach((node,i)=>branch('devices',i,node,[origin,...legs[i]]));
    }
    this.lines.replaceChildren(...paths);
    for(const [key,{dot}] of this.dots)if(!active.has(key)){dot.remove();this.dots.delete(key);}
  }
}
if(!customElements.get(TAG)){
  customElements.define(TAG,PowerFlowFlex);
  window.customCards??=[];
  window.customCards.push({type:TAG,name:'Power Flow Flex',description:'Compact live power flow diagram for solar, storage and other devices.'});
}
