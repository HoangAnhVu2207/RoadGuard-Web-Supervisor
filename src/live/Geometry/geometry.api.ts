import {request,ApiError} from '../core/http';
export type Position=[longitude:number,latitude:number];
export type Line={type:'LineString';coordinates:Position[]};
type Polygon={type:'Polygon';coordinates:Position[][]};
type MultiPolygon={type:'MultiPolygon';coordinates:Position[][][]};
type Area=Polygon|MultiPolygon;
type Shape=Line|Area;
export type WidthProfile={fromOffsetMeters:number;toOffsetMeters:number;widthMeters:number};
export type Segment={
 id:string;sequence:number;startStationMeters:number|null;endStationMeters:number|null;
 fromOffsetMeters?:number|null;toOffsetMeters?:number|null;wgs84Geometry?:Shape;
};
export const segmentColors=['#b24d20','#226960','#794f92','#9a6305'];
function validPosition(point:unknown):point is Position {
 return Array.isArray(point)&&point.length>=2&&Number.isFinite(point[0])&&Number.isFinite(point[1])
   &&Math.abs(point[0])<=180&&Math.abs(point[1])<=90;
}
export function validLine(shape?:Shape):shape is Line {
 if(shape?.type!=='LineString'||!Array.isArray(shape.coordinates)||shape.coordinates.length<2) return false;
 const [start]=shape.coordinates;
 return shape.coordinates.every(validPosition)&&shape.coordinates.some(point=>point[0]!==start[0]||point[1]!==start[1]);
}
function validRings(rings:Position[][]) {
 return Array.isArray(rings)&&rings.length>0&&rings.every(ring=>{
   if(!Array.isArray(ring)||ring.length<4||!ring.every(validPosition)) return false;
   const [first]=ring,last=ring[ring.length-1];
   return first[0]===last[0]&&first[1]===last[1];
 });
}
export function validArea(shape?:Shape):shape is Area {
 if(shape?.type==='Polygon') return validRings(shape.coordinates);
 return shape?.type==='MultiPolygon'&&Array.isArray(shape.coordinates)&&shape.coordinates.length>0&&shape.coordinates.every(validRings);
}
type Submission={projectId:string;draftId:string;roadSectionId?:string;status:string;confirmedRouteVersionId?:string;version:string};
type Readiness={ready:boolean;missingFields:string[];errors:string[];warnings:string[];crsStatus:string;sampleOnly:boolean};
type Draft={id:string;projectId:string;roadName:string;roadCode:string;version:string;status:string;sourceCrs:number;editedCoordinates:{x:number;y:number}[];readiness?:Readiness};
type SegmentSet={id:string;routeVersionId:string;status:string;version:string};
type PublishedSegments=SegmentSet&{segments:Segment[]};
type RouteGeometry={projectId:string;roadSectionId:string;routeVersionId:string;wgs84Centerline?:Line;widthProfile?:WidthProfile[]|null;sampleOnly?:boolean};
type SegmentDetails={segments:Segment[];route?:RouteGeometry;warning?:string};
export type PavementLayoutSummary={
 id:string;
 name?:string;
 status?:string;
 slabCount?:number;
 jointCount?:number;
 slabsGeoJson?:{type:'FeatureCollection';features:unknown[]};
 jointsGeoJson?:{type:'FeatureCollection';features:unknown[]};
 geoJson?:{type:'FeatureCollection';features:unknown[]};
};
export type RoutePreviewResult={
 ready?:boolean;
 warnings?:string[];
 errors?:string[];
 effectiveFrom?:string;
 summary?:string;
 routeVersionNumber?:number;
};
const packageMismatch='Gói hình học không khớp tuyến và bộ đoạn đã chọn.';

function matchesRoute(route:RouteGeometry|undefined,project:string,roadSectionId:string,routeVersionId:string){
 return route?.projectId===project&&route.roadSectionId===roadSectionId&&route.routeVersionId===routeVersionId;
}
function publishedFor(set:SegmentSet|undefined,routeVersionId:string){
 return set?.routeVersionId===routeVersionId&&set.status==='PUBLISHED';
}
function matchesSet(set:PublishedSegments|undefined,routeVersionId:string,id:string){
 return set?.id===id&&publishedFor(set,routeVersionId)&&Array.isArray(set.segments);
}
export async function geometry(project:string,signal:AbortSignal){
 const base='/projects/'+project;
 let submission:Submission;
 try{ submission=await request(base+'/road-geometry-submission',{signal}); }
 catch(e){if(e instanceof ApiError&&e.status===404)return null;throw e;}
 if(!submission?.draftId)return null;
 if(submission.projectId!==project) throw Error('Bản trình tim tuyến không thuộc dự án đã chọn.');
 const projectDraftPath=base+'/road-geometry-drafts/'+submission.draftId;
 const sectionDraftPath=submission.roadSectionId
   ? base+'/road-sections/'+submission.roadSectionId+'/geometry-drafts/'+submission.draftId
   : undefined;
 let draft:Draft;
 let draftPath=projectDraftPath;
 try {
   draft=await request<Draft>(projectDraftPath,{signal});
 } catch(e) {
   if (sectionDraftPath && e instanceof ApiError && e.status===404) {
     draftPath=sectionDraftPath;
     draft=await request<Draft>(sectionDraftPath,{signal});
   } else {
     throw e;
   }
 }
 if(draft.projectId!==project||draft.id!==submission.draftId) throw Error('Bản trình tim tuyến không khớp dự án đã chọn.');
 const readiness=draft.readiness ?? (draft.status==='SUBMITTED' ? await request<Readiness>(projectDraftPath+'/readiness',{signal}) : undefined);
 let line:Line|undefined;
 let widthProfile:WidthProfile[]=[];
 let sampleOnly=readiness?.sampleOnly===true;
 let sets:SegmentSet[]=[];
 let routePath:string|undefined;
 const {roadSectionId,confirmedRouteVersionId}=submission;
 let routeWarning:string|undefined;
 if(roadSectionId&&confirmedRouteVersionId){
   routePath=base+'/road-sections/'+roadSectionId+'/versions/'+confirmedRouteVersionId;
   const [shape,setsPage]=await Promise.all([
     request<RouteGeometry>(routePath+'/geometry',{signal}),
     request<{items:SegmentSet[]}>(routePath+'/segment-sets?status=PUBLISHED&pageSize=50',{signal}),
   ]);
   if(matchesRoute(shape,project,roadSectionId,confirmedRouteVersionId)){
     sampleOnly=shape.sampleOnly===true;
     line=shape.wgs84Centerline;
     widthProfile=shape.widthProfile??[];
   } else {
     routeWarning='Hình học không khớp phiên bản tuyến đã chọn.';
   }
   sets=setsPage.items.filter(set=>publishedFor(set,confirmedRouteVersionId));
 } else if (draft.sourceCrs===4326 && !sampleOnly && Array.isArray(draft.editedCoordinates)){
   line={type:'LineString',coordinates:draft.editedCoordinates.map(point=>[point.x,point.y])};
 }
 return {draft,draftPath,submission,sets,line,readiness,routePath,widthProfile,sampleOnly,routeWarning};
}
export async function segmentSet(project:string,roadSectionId:string,routeVersionId:string,routePath:string,id:string,signal:AbortSignal):Promise<SegmentDetails>{
 const query=new URLSearchParams({routeVersionId,segmentSetId:id});
 let warning:string|undefined;
 try{
   const packet=await request<{projectId:string;route:RouteGeometry;segmentSet:PublishedSegments}>(
     '/projects/'+project+'/geometry-package?'+query,{signal});
   if(packet?.projectId===project&&matchesRoute(packet.route,project,roadSectionId,routeVersionId)
     &&matchesSet(packet.segmentSet,routeVersionId,id)){
     return {segments:packet.segmentSet.segments,route:packet.route};
   }
   warning=packageMismatch;
 }catch(error){
   if(!(error instanceof ApiError)||error.status!==404)throw error;
 }
 const fallback=await request<PublishedSegments>(routePath+'/segment-sets/'+id,{signal});
 if(!matchesSet(fallback,routeVersionId,id)) throw Error('Bộ đoạn không khớp phiên bản tuyến đã chọn.');
 return {segments:fallback.segments,warning};
}
export async function loadPavementLayouts(project:string,routePath:string,segmentSetId:string,signal:AbortSignal):Promise<PavementLayoutSummary[]>{
 try{
   const res=await request<{items?:PavementLayoutSummary[]}|PavementLayoutSummary[]>(
     routePath+'/segment-sets/'+segmentSetId+'/pavement-layouts',{signal});
   const items=Array.isArray(res)?res:(res?.items??[]);
   if(!items.length) return [];
   return await Promise.all(items.slice(0,4).map(async item=>{
     if(item.slabsGeoJson||item.jointsGeoJson||item.geoJson) return item;
     try {
       return await request<PavementLayoutSummary>('/projects/'+project+'/pavement-layouts/'+item.id,{signal});
     } catch {
       return item;
     }
   }));
 }catch{
   return [];
 }
}
export async function previewRouteDraft(project:string,draft:string,version:string,reason:string,date:string,roadSectionId?:string):Promise<RoutePreviewResult>{
 const {requestToken}=await request<{requestToken:string}>('/auth/web/csrf');
 const headers={'Content-Type':'application/json','X-CSRF-TOKEN':requestToken,'If-Match':version.startsWith('"')?version:'"'+version+'"'};
 const body=JSON.stringify({expectedCurrentVersionId:null,effectiveFrom:date?date+'T00:00:00+07:00':undefined,reason:reason||undefined});
 const path=roadSectionId
   ?'/projects/'+project+'/road-sections/'+roadSectionId+'/geometry-drafts/'+draft+'/preview'
   :'/projects/'+project+'/road-geometry-drafts/'+draft+'/preview';
 try{
   return await request<RoutePreviewResult>(path,{method:'POST',headers,body});
 }catch(error){
   if(roadSectionId&&error instanceof ApiError&&error.status===404){
     return request<RoutePreviewResult>('/projects/'+project+'/road-geometry-drafts/'+draft+'/preview',{method:'POST',headers,body});
   }
   throw error;
 }
}
export async function decideRoute(project:string,draft:string,version:string,action:'confirm'|'reject',reason:string,date:string,key:string){
 const {requestToken}=await request<{requestToken:string}>('/auth/web/csrf');
 const headers={'Content-Type':'application/json','X-CSRF-TOKEN':requestToken,'Idempotency-Key':key,'If-Match':version.startsWith('"')?version:'"'+version+'"'};
 return request('/projects/'+project+'/road-geometry-drafts/'+draft+'/'+action,{method:'POST',headers,
 body:JSON.stringify(action==='confirm'?{expectedCurrentVersionId:null,effectiveFrom:date+'T00:00:00+07:00',reason}:{reason})});
}
