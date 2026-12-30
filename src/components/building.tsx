'use client';

import {useState} from 'react';
import {Box, Cpu, Network, Shield} from 'lucide-react';

type Point = readonly [number, number, number];
const iso = ([x,y,z]: Point) => [385 + (x-y)*.87, 312 + (x+y)*.435 - z].map(Math.round);
const points = (...values: Point[]) => values.map(value => iso(value).join(',')).join(' ');
const plane = (x:number,y:number,w:number,d:number,z:number) => points([x,y,z],[x+w,y,z],[x+w,y+d,z],[x,y+d,z]);
const grid = Array.from({length:19}, (_,index) => (index-9)*30);
const floors = [
  {id:'automation', z:-82, pins:[[-115,20], [0,54], [90,55]]},
  {id:'networks', z:0, pins:[[-118,-36],[22,49],[106,43]]},
  {id:'security', z:82, pins:[[-115,50],[9,52],[113,42]]},
] as const;

function Volume({x,y,z,w,d,h,kind='structure'}: {x:number;y:number;z:number;w:number;d:number;h:number;kind?:string}) {
  return <g className={`volume ${kind}`}>
    <polygon className="west" points={points([x,y+d,z],[x+w,y+d,z],[x+w,y+d,z+h],[x,y+d,z+h])}/>
    <polygon className="east" points={points([x+w,y,z],[x+w,y+d,z],[x+w,y+d,z+h],[x+w,y,z+h])}/>
    <polygon className="top" points={plane(x,y,w,d,z+h)}/>
  </g>;
}

function Floor({floor}: {floor: typeof floors[number]}) {
  const {id,z,pins} = floor;
  const racks = id === 'networks' ? [[-113,-54],[-90,-54],[-67,-54],[-44,-54],[22,-41],[46,-41],[70,-41]] : id === 'automation' ? [[-108,-57],[-47,-48],[29,-55],[89,-32]] : [[-110,-58],[-63,-49],[33,-55],[88,-47]];
  return <g className={`building-floor floor-${id}`}>
    <Volume x={-157} y={-99} z={z-8} w={314} d={198} h={8} kind="slab"/>
    <g className="tiles">
      {Array.from({length:14},(_,i) => <polyline key={i} points={points([-151+i*23,-96,z+.3],[-151+i*23,96,z+.3])}/>)}
      {Array.from({length:9},(_,i) => <polyline key={i} points={points([-153,-91+i*23,z+.3],[153,-91+i*23,z+.3])}/>)}
      <polygon points={plane(-141,-85,282,170,z+1)}/>
      <polygon points={plane(-125,-71,250,141,z+1)}/>
      <polyline points={points([-140,-4,z+1],[-31,-4,z+1],[-31,73,z+1],[142,73,z+1])}/>
      <polyline points={points([108,-90,z+1],[108,-7,z+1],[148,-7,z+1])}/>
    </g>
    <Volume x={-151} y={-92} z={z} w={299} d={5} h={35} kind="wall"/>
    <Volume x={-151} y={-87} z={z} w={5} d={134} h={35} kind="wall"/>
    <Volume x={-38} y={-82} z={z} w={4} d={62} h={28} kind="wall"/>
    <Volume x={92} y={-78} z={z} w={4} d={52} h={29} kind="wall"/>
    <g className="mullions">
      {Array.from({length:15},(_,i)=><polyline key={i} points={points([-139+i*19,-86,z+1],[-139+i*19,-86,z+33])}/>)}
      {Array.from({length:7},(_,i)=><polyline key={i} points={points([-145,-78+i*18,z+1],[-145,-78+i*18,z+33])}/>)}
      {[8,17,25].map(h=><polyline key={h} points={points([-145,47,z+h],[-145,-86,z+h],[148,-86,z+h])}/>)}
    </g>
    {racks.map(([x,y],index) => <g key={x}>
      <Volume x={x} y={y} z={z} w={id==='networks'?15:28} d={id==='networks'?24:21} h={id==='networks'?30:12} kind={id==='networks'?'rack':'equipment'}/>
      {Array.from({length:id==='networks'?8:3},(_,i) => <polyline className="rack-detail" key={i} points={points([x+2,y+(id==='networks'?24:21),z+3+i*3],[x+12,y+(id==='networks'?24:21),z+3+i*3])}/>)}
      {index%2===0 && <circle className="equipment-light" cx={iso([x+6,y+24,z+8])[0]} cy={iso([x+6,y+24,z+8])[1]} r="1.6"/>}
    </g>)}
    <Volume x={131} y={-67} z={z} w={5} d={100} h={29} kind="glass"/>
    <Volume x={-59} y={70} z={z} w={184} d={4} h={16} kind="glass"/>
    <g className="mullions">
      {Array.from({length:8},(_,i)=><polyline key={i} points={points([-48+i*23,74,z+1],[-48+i*23,74,z+15])}/>)}
      {Array.from({length:5},(_,i)=><polyline key={i} points={points([136,-56+i*18,z+1],[136,-56+i*18,z+27])}/>)}
    </g>
    <g className="signals">
      <polyline className="signal-back" points={points([-143,77,z+2],[123,77,z+2],[123,-14,z+2],[10,-14,z+2],[10,-70,z+2])}/>
      <polyline className="signal-line" points={points([-143,77,z+2],[123,77,z+2],[123,-14,z+2],[10,-14,z+2],[10,-70,z+2])}/>
      {pins.map(([x,y]) => {
        const [cx,cy] = iso([x,y,z+3]);
        return <g key={x}><polyline className="signal-line branch" points={points([x,77,z+2],[x,y,z+2])}/><circle className="node-halo" cx={cx} cy={cy} r="9"/><circle className="node-pin" cx={cx} cy={cy} r="3"/></g>;
      })}
    </g>
    <polyline className="slab-edge" points={points([-157,99,z],[157,99,z],[157,-99,z])}/>
  </g>;
}

export function Building({labels}: {labels: {model:string;modelTitle:string;security:string;networks:string;automation:string;dimensions:string}}) {
  const [active,setActive] = useState<'security'|'networks'|'automation'>('networks');
  const layers = [{id:'security',Icon:Shield},{id:'networks',Icon:Network},{id:'automation',Icon:Cpu}] as const;
  return <div className="model" data-active={active}>
    <div className="model-head"><span><Box size={15}/>{labels.model}</span></div>
    <svg className="building-drawing" viewBox="15 19 740 495" role="img" aria-label={labels.modelTitle}>
      <defs>
        <radialGradient id="drawGlow"><stop stopColor="var(--accent)" stopOpacity=".13"/><stop offset="1" stopColor="var(--accent)" stopOpacity="0"/></radialGradient>
        <linearGradient id="slabFill" x2="1" y2="1"><stop stopColor="var(--plan-top)"/><stop offset="1" stopColor="var(--plan-side)"/></linearGradient>
        <filter id="signalGlow"><feGaussianBlur stdDeviation="4"/></filter>
      </defs>
      <ellipse cx="386" cy="328" rx="327" ry="176" fill="url(#drawGlow)"/>
      <g className="footprint">
        {grid.map(i => <g key={i}><polyline points={points([i,-225,-119],[i,225,-119])}/><polyline points={points([-259,i,-119],[259,i,-119])}/></g>)}
        <polygon points={plane(-175,-116,350,232,-119)}/>
        <polygon points={plane(-187,-126,374,252,-119)}/>
      </g>
      <g className="guides">
        {[[-157,99],[157,99],[157,-99],[-157,-99]].map(([x,y]) => <polyline key={x+':'+y} points={points([x,y,-118],[x,y,139])}/>)}
        <polyline className="tower-path" points={points([123,77,-112],[123,77,96])}/>
      </g>
      {floors.map(floor => <Floor key={floor.id} floor={floor}/>)}
      <g className="drawing-notation">
        <path d="M584 169h68v-25h40M591 250h101M584 332h68v25h40"/>
        <circle cx="584" cy="169" r="3"/><circle cx="591" cy="250" r="3"/><circle cx="584" cy="332" r="3"/>
        <text x="698" y="147">L03</text><text x="698" y="253">L02</text><text x="698" y="360">L01</text>
      </g>
    </svg>
    <div className="model-footer">
      <div className="model-layers" role="group" aria-label={labels.model}>{layers.map(({id,Icon}) =>
        <button type="button" key={id} aria-pressed={active===id} onClick={() => setActive(id)}><Icon size={15}/>{labels[id]}</button>)}</div>
      <span className="model-caption">{labels.dimensions}</span>
    </div>
  </div>;
}
