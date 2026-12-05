import type {Line, Position, Segment, WidthProfile} from '../Geometry/geometry.api';

const metersPerDegree=Math.PI*6378137/180;
const offsetTolerance=1e-6;

function widthsAlongSegment(segment:Segment,profile:WidthProfile[]){
  const {fromOffsetMeters,toOffsetMeters}=segment;
  if(fromOffsetMeters==null||toOffsetMeters==null||!Number.isFinite(fromOffsetMeters)
    ||!Number.isFinite(toOffsetMeters)||toOffsetMeters<=fromOffsetMeters) return;
  const intersecting=profile.filter(row=>row.fromOffsetMeters<toOffsetMeters&&row.toOffsetMeters>fromOffsetMeters)
    .sort((a,b)=>a.fromOffsetMeters-b.fromOffsetMeters);
  let covered=fromOffsetMeters;
  const widths:{endFraction:number;widthMeters:number}[]=[];
  for(const row of intersecting){
    const start=Math.max(fromOffsetMeters,row.fromOffsetMeters);
    const end=Math.min(toOffsetMeters,row.toOffsetMeters);
    if(Math.abs(start-covered)>offsetTolerance||end<=covered||!Number.isFinite(row.widthMeters)||row.widthMeters<=0) return;
    widths.push({endFraction:(end-fromOffsetMeters)/(toOffsetMeters-fromOffsetMeters),widthMeters:row.widthMeters});
    covered=end;
  }
  if(widths.length>0&&Math.abs(covered-toOffsetMeters)<=offsetTolerance) return widths;
}

export function segmentRing(segment:Segment,line:Line,profile:WidthProfile[]):Position[]|undefined{
  const widths=widthsAlongSegment(segment,profile);
  if(!widths) return;
  const points=line.coordinates.filter(([x,y],index,all)=>index===0||x!==all[index-1][0]||y!==all[index-1][1]);
  if(points.length<2) return;
  const longitudeScale=metersPerDegree*Math.cos(points[0][1]*Math.PI/180);
  if(longitudeScale<1) return;
  let totalLength=0;
  const edges=points.slice(1).map(([lng,lat],index)=>{
    const east=(lng-points[index][0])*longitudeScale;
    const north=(lat-points[index][1])*metersPerDegree;
    const length=Math.hypot(east,north);
    totalLength+=length;
    return {length,end:totalLength,normal:[-north/length,east/length] as Position};
  });
  const left:Position[]=[],right:Position[]=[];
  let band=0;
  const append=([lng,lat]:Position,[east,north]:Position)=>{
    const half=widths[band].widthMeters/2;
    const offsetLng=half*east/longitudeScale;
    const offsetLat=half*north/metersPerDegree;
    left.push([lng+offsetLng,lat+offsetLat]);
    right.push([lng-offsetLng,lat-offsetLat]);
  };

  append(points[0],edges[0].normal);
  for(const [index,edge] of edges.entries()){
    const start=points[index],end=points[index+1];
    const next=edges[index+1]?.normal??edge.normal;
    // Locate changes in confirmed width along the mapped segment.
    while(band+1<widths.length&&widths[band].endFraction*totalLength<edge.end-offsetTolerance){
      const ratio=(widths[band].endFraction*totalLength-(edge.end-edge.length))/edge.length;
      const boundary:Position=[start[0]+(end[0]-start[0])*ratio,start[1]+(end[1]-start[1])*ratio];
      append(boundary,edge.normal);
      band++;
      append(boundary,edge.normal);
    }
    // Cap the miter at tight bends to keep the outline near the centerline.
    const projection=Math.max(.5,1+edge.normal[0]*next[0]+edge.normal[1]*next[1]);
    const corner:Position=[(edge.normal[0]+next[0])/projection,(edge.normal[1]+next[1])/projection];
    append(end,corner);
    if(band+1<widths.length&&Math.abs(widths[band].endFraction*totalLength-edge.end)<=offsetTolerance){
      band++;
      append(end,corner);
    }
  }

  return [...left,...right.reverse(),left[0]];
}
