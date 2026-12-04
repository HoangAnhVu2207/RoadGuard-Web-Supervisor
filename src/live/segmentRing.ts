import type {Line, Segment, WidthProfile} from './geometry.api';

type Point=[number,number];
const defaultWidthMeters=8;
const metersPerDegree=Math.PI*6378137/180;

export function segmentWidth(segment:Segment,profile:WidthProfile[]){
  const {fromOffsetMeters,toOffsetMeters}=segment;
  const row=profile.find(item=>fromOffsetMeters!=null&&toOffsetMeters!=null
    && item.fromOffsetMeters<=fromOffsetMeters && item.toOffsetMeters>=toOffsetMeters);
  return row&&Number.isFinite(row.widthMeters)&&row.widthMeters>0 ? row.widthMeters : defaultWidthMeters;
}

export function segmentRing(line:Line,widthMeters:number):Point[]|undefined{
  const points=line.coordinates.filter(([x,y],index,all)=>index===0||x!==all[index-1][0]||y!==all[index-1][1]);
  if(points.length<2)return;
  const longitudeScale=metersPerDegree*Math.cos(points[0][1]*Math.PI/180);
  if(longitudeScale<1)return;
  const normals:Point[]=points.slice(1).map(([lng,lat],index)=>{
    const east=(lng-points[index][0])*longitudeScale;
    const north=(lat-points[index][1])*metersPerDegree;
    const length=Math.hypot(east,north);
    return [-north/length,east/length];
  });
  const left:Point[]=[],right:Point[]=[];
  const half=widthMeters/2;

  for(const [index,[lng,lat]] of points.entries()){
    const before=normals[Math.max(0,index-1)];
    const after=normals[Math.min(normals.length-1,index)];
    // Cap the miter at tight bends to keep the outline near the centerline.
    const projection=1+before[0]*after[0]+before[1]*after[1];
    const east=half*(before[0]+after[0])/Math.max(.5,projection)/longitudeScale;
    const north=half*(before[1]+after[1])/Math.max(.5,projection)/metersPerDegree;
    left.push([lng+east,lat+north]);
    right.push([lng-east,lat-north]);
  }
  return [...left,...right.reverse(),left[0]];
}
