import {useEffect,useRef,useState} from 'react';
import {Map,NavigationControl} from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import s from './Geometry.module.scss';
const coords=[[106.497,10.947],[106.500,10.948],[106.503,10.9475],[106.506,10.949],[106.509,10.950]];
const labels=['Km 0+000 – 0+600','Km 0+600 – 1+200','Km 1+200 – 1+800','Km 1+800 – 2+400'];
export default function Geometry(){
 const host=useRef<HTMLDivElement>(null),map=useRef<Map|null>(null),[part,setPart]=useState(0),[ready,setReady]=useState(false),[error,setError]=useState(false);
 useEffect(()=>{if(!host.current)return;let m:Map;
 try{m=new Map({container:host.current,style:{version:8,sources:{},layers:[{id:'paper',type:'background',paint:{'background-color':'#f4eee4'}}]},bounds:[[106.495,10.945],[106.511,10.952]],fitBoundsOptions:{padding:16},attributionControl:false});}catch{setError(true);return}
 map.current=m;m.addControl(new NavigationControl({showCompass:false}));m.on('load',()=>{m.addSource('sections',{type:'geojson',data:{type:'FeatureCollection',features:labels.map((_,i)=>({type:'Feature',properties:{idx:i},geometry:{type:'LineString',coordinates:[coords[i],coords[i+1]]}}))}});m.addLayer({id:'base',type:'line',source:'sections',paint:{'line-color':'#ab9987','line-width':7}});m.addLayer({id:'pick',type:'line',source:'sections',filter:['==',['get','idx'],0],paint:{'line-color':'#b54d17','line-width':11}});m.on('click','base',e=>{const i=e.features?.[0]?.properties.idx;if(typeof i==='number')setPart(i)});setReady(true)});return()=>{m.remove();map.current=null}},[]);
 useEffect(()=>{if(ready)map.current?.setFilter('pick',['==',['get','idx'],part])},[ready,part]);
 return <><div className="heading"><div><div className="eyebrow">KÊNH ĐÔNG · BẢN TRÌNH 02</div><h1>Tuyến và đoạn</h1></div></div><div className="two"><section className="panel stack"><h2>Tuyến Kênh Đông</h2><div className={s.map} ref={host} aria-label="Bản đồ mẫu WGS84"/>{error&&<p>Thiết bị không hỗ trợ bản đồ. Chọn đoạn trong danh sách.</p>}<div className={s.scale}>{labels.map((l,i)=><button key={l} aria-label={l} aria-pressed={part===i} onClick={()=>setPart(i)}>{String(i+1).padStart(2,'0')}</button>)}</div><strong aria-live="polite">Đoạn {part+1} · {labels[part]}</strong><p className="sub">Sơ đồ hình học minh họa · WGS84</p></section><aside className="panel"><h2>4 đoạn tuyến</h2>{labels.map((l,i)=><button className="rowbtn" key={l} aria-pressed={part===i} onClick={()=>setPart(i)}>Đoạn {i+1} · {l}</button>)}</aside></div></>
}
