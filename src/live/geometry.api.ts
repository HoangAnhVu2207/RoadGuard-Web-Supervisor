import {request,ApiError} from './http';
export type Line={type:string;coordinates:[number,number][]};
export type WidthProfile={fromOffsetMeters:number;toOffsetMeters:number;widthMeters:number};
export type Segment={
 id:string;sequence:number;startStationMeters:number|null;endStationMeters:number|null;
 fromOffsetMeters?:number;toOffsetMeters?:number;wgs84Geometry?:Line;
};
export const segmentColors=['#b24d20','#226960','#794f92','#9a6305'];
export function validLine(line?:Line):line is Line {
 return line?.type==='LineString'&&Array.isArray(line.coordinates)&&line.coordinates.length>1&&line.coordinates.every(p=>
  Array.isArray(p)&&Number.isFinite(p[0])&&Number.isFinite(p[1])&&Math.abs(p[0])<=180&&Math.abs(p[1])<=90);
}
type Submission={draftId:string;roadSectionId?:string;status:string;confirmedRouteVersionId?:string;version:string};
type Readiness={ready:boolean;missingFields:string[];errors:string[];warnings:string[];crsStatus:string;sampleOnly:boolean};
type Draft={roadName:string;roadCode:string;version:string;status:string;sourceCrs:number;editedCoordinates:{x:number;y:number}[];readiness?:Readiness};
type SegmentSet={id:string;status:string;version:string};
export async function geometry(project:string,signal:AbortSignal){
 const base='/projects/'+project;
 let submission:Submission;
 try{ submission=await request(base+'/road-geometry-submission',{signal}); }
 catch(e){if(e instanceof ApiError&&e.status===404)return null;throw e;}
 if(!submission?.draftId)return null;
 const draftPath=base+'/road-geometry-drafts/'+submission.draftId;
 const draft=await request<Draft>(draftPath,{signal});
 const readiness=draft.readiness ?? (draft.status==='SUBMITTED' ? await request<Readiness>(draftPath+'/readiness',{signal}) : undefined);
 let line:Line|undefined;
 let widthProfile:WidthProfile[]=[];
 let sampleOnly=false;
 let sets:SegmentSet[]=[];
 let routePath:string|undefined;
 if(submission.roadSectionId&&submission.confirmedRouteVersionId){
 routePath=base+'/road-sections/'+submission.roadSectionId+'/versions/'+submission.confirmedRouteVersionId;
 const [shape,setsPage]=await Promise.all([request<{wgs84Centerline?:Line;widthProfile?:WidthProfile[];sampleOnly?:boolean}>(routePath+'/geometry',{signal}),
 request<{items:SegmentSet[]}>(routePath+'/segment-sets?status=PUBLISHED&pageSize=50',{signal})]);
 sampleOnly=shape.sampleOnly===true;
 line=sampleOnly?undefined:shape.wgs84Centerline;
 widthProfile=shape.widthProfile??[];
 sets=setsPage.items;
 } else if (draft.sourceCrs===4326 && !readiness?.sampleOnly && Array.isArray(draft.editedCoordinates)){
   line={type:'LineString',coordinates:draft.editedCoordinates.map(point=>[point.x,point.y])};
 }
 return {draft,submission,sets,line,readiness,routePath,widthProfile,sampleOnly};
}
export async function segmentSet(project:string,routeVersionId:string,routePath:string,id:string,signal:AbortSignal){
 const query=new URLSearchParams({routeVersionId,segmentSetId:id});
 try{
   const packet=await request<{
     projectId:string; route:{roadSectionId:string;routeVersionId:string;wgs84Centerline?:Line;sampleOnly?:boolean},
     segmentSet:{id:string;routeVersionId:string;segments:Segment[]};
   }>('/projects/'+project+'/geometry-package?'+query,{signal});
   if(packet.projectId!==project||packet.route.routeVersionId!==routeVersionId||
      !routePath.endsWith('/road-sections/'+packet.route.roadSectionId+'/versions/'+routeVersionId)||
      packet.segmentSet.id!==id||packet.segmentSet.routeVersionId!==routeVersionId){
     throw Error('Gói hình học không khớp tuyến và bộ đoạn đã chọn.');
   }
   return {segments:packet.segmentSet.segments,line:packet.route.wgs84Centerline,sampleOnly:packet.route.sampleOnly};
 }catch(error){
   if(!(error instanceof ApiError)||error.status!==404)throw error;
   return request<{segments:Segment[];line?:Line;sampleOnly?:boolean}>(routePath+'/segment-sets/'+id,{signal});
 }
}
export async function decideRoute(project:string,draft:string,version:string,action:'confirm'|'reject',reason:string,date:string,key:string){
 const {requestToken}=await request<{requestToken:string}>('/auth/web/csrf');
 const headers={'Content-Type':'application/json','X-CSRF-TOKEN':requestToken,'Idempotency-Key':key,'If-Match':version.startsWith('"')?version:'"'+version+'"'};
 return request('/projects/'+project+'/road-geometry-drafts/'+draft+'/'+action,{method:'POST',headers,
 body:JSON.stringify(action==='confirm'?{expectedCurrentVersionId:null,effectiveFrom:date+'T00:00:00+07:00',reason}:{reason})});
}
