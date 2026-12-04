import {useEffect, useMemo, useRef, useState} from 'react';
import * as maplibregl from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import 'maplibre-gl/dist/maplibre-gl.css';
import './RouteMap.scss';
import {validLine, segmentColors, type Line, type Segment, type WidthProfile} from './geometry.api';
import {segmentRing,segmentWidth} from './segmentRing';

maplibregl.setWorkerUrl(workerUrl);

type Position = [longitude: number, latitude: number];
const emptySegments: Segment[] = [];
const emptyWidthProfile: WidthProfile[] = [];
const noSelection = '';
const selectedLayers = ['selected', 'selection-outline'];
const selectionFilter = (id: string): maplibregl.FilterSpecification => ['==', ['get', 'segmentId'], id];
const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function boundsOf(points: Position[]) {
  const bounds = new maplibregl.LngLatBounds(points[0], points[0]);
  for (const point of points) bounds.extend(point);
  return bounds;
}

function fit(map: maplibregl.Map, points: Position[], duration = reducedMotion() ? 0 : 280) {
  if (points.length > 1) {
    map.fitBounds(boundsOf(points), {padding: 44, maxZoom: 18, duration});
  }
}

export default function RouteMap({
  line, segments = emptySegments, widthProfile = emptyWidthProfile, selected = noSelection, onSelect, position,
}: {line?: Line; segments?: Segment[]; widthProfile?: WidthProfile[]; selected?: string; onSelect?: (id: string) => void; position?: Position}) {
  const element = useRef<HTMLDivElement>(null);
  const activeMap = useRef<maplibregl.Map>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [tileError, setTileError] = useState(false);
  const lng = position?.[0];
  const lat = position?.[1];
  const isPositionMap = lng !== undefined && lat !== undefined;

  const features=useMemo(()=>segments.flatMap((segment,index)=>{
    if(!validLine(segment.wgs84Geometry))return [];
    const ring=segmentRing(segment.wgs84Geometry,segmentWidth(segment,widthProfile));
    return ring?[{
      type:'Feature' as const,
      properties:{segmentId:segment.id,color:segmentColors[index%segmentColors.length]},
      geometry:{type:'Polygon' as const,coordinates:[ring]},
    }]:[];
  }),[segments,widthProfile]);
  const road=validLine(line)?line:undefined;
  const coords=useMemo(()=>[...(road?.coordinates??[]),...features.flatMap(feature=>feature.geometry.coordinates[0])],[road,features]);

  useEffect(() => {
    if (!element.current) return;
    setReady(false);
    setFailed(false);
    setTileError(false);
    if (coords.length < 2 && (lng === undefined || lat === undefined)) return;

    let map: maplibregl.Map | undefined;
    try {
      map = new maplibregl.Map({
        container: element.current,
        ...(coords.length > 1 ? {bounds: boundsOf(coords), fitBoundsOptions: {padding: 42, maxZoom: 18}} : {center: [lng!, lat!], zoom: 17}),
        dragRotate: false,
        attributionControl: false,
        locale: {
          'Map.Title': 'Bản đồ',
          'Marker.Title': 'Vị trí thiết bị bay',
          'NavigationControl.ZoomIn': 'Phóng to bản đồ',
          'NavigationControl.ZoomOut': 'Thu nhỏ bản đồ',
          'AttributionControl.ToggleAttribution': 'Hiện nguồn bản đồ',
          'AttributionControl.MapFeedback': 'Góp ý về bản đồ',
        },
        style: {version: 8, sources: {
          osm: {
            type: 'raster', tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'], tileSize: 256, maxzoom: 19,
            attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
          },
          route: {type: 'geojson', data: {type: 'FeatureCollection', features: road ? [{
            type: 'Feature', properties: {}, geometry: {type: 'LineString', coordinates: road.coordinates},
          }] : []}},
          segments: {type: 'geojson', data: {type: 'FeatureCollection', features}},
        }, layers: [
          {id: 'background', type: 'background', paint: {'background-color': '#efece3'}},
          {id: 'osm', type: 'raster', source: 'osm', paint: {'raster-saturation': -.63}},
          {id: 'route', type: 'line', source: 'route', paint: {
            'line-color': '#8f411d', 'line-width': features.length ? 1 : 3, 'line-opacity': features.length ? .4 : 1,
            ...(features.length ? {'line-dasharray': [3, 4]} : {}),
          }},
          {id: 'segment-halo', type: 'line', source: 'segments', paint: {'line-color': '#fffaf4', 'line-width': 3.5}},
          {id: 'segments', type: 'line', source: 'segments', paint: {'line-color': ['get','color'], 'line-width': 1.65}},
          {id: 'selected', type: 'line', source: 'segments', filter: selectionFilter(noSelection),
            paint: {'line-color': '#fffaf4', 'line-width': 5}},
          {id: 'selection-outline', type: 'line', source: 'segments', filter: selectionFilter(noSelection),
            paint: {'line-color': '#9d360c', 'line-width': 2.75}},
          {id: 'target', type: 'fill', source: 'segments', paint: {'fill-opacity': 0}},
        ]},
      });
      activeMap.current = map;
      map.scrollZoom.disable();
      map.addControl(new maplibregl.NavigationControl({showCompass: false}));
      map.addControl(new maplibregl.AttributionControl({compact: false}));
      if (lng !== undefined && lat !== undefined) {
        new maplibregl.Marker({color: '#a44216'}).setLngLat([lng, lat]).addTo(map);
      }
      const mapCanvas = map.getCanvas();
      mapCanvas.tabIndex = 0;
      mapCanvas.addEventListener('webglcontextlost', () => setFailed(true));
      mapCanvas.addEventListener('webglcontextrestored', () => setFailed(false));
      const renderedLayer = features.length ? 'segments' : road ? 'route' : undefined;
      const markReady = () => {
        if (!map?.isStyleLoaded()) return;
        if (renderedLayer && map.queryRenderedFeatures({layers: [renderedLayer]}).length === 0) return;
        map.off('render', markReady);
        setReady(true);
      };
      map.on('render', markReady);
      map.on('error', event => {
        if ('sourceId' in event && event.sourceId === 'osm') setTileError(true);
        if (event.error?.message.includes('Worker failed to load')) setFailed(true);
      });
      map.on('click', 'target', event => {
        const id = event.features?.[0]?.properties.segmentId;
        if (typeof id === 'string') onSelect?.(id);
      });
      map.on('mouseenter', 'target', () => { mapCanvas.style.cursor = 'pointer'; });
      map.on('mouseleave', 'target', () => { mapCanvas.style.cursor = ''; });
    } catch {
      setFailed(true);
    }
    return () => {
      activeMap.current = null;
      map?.remove();
    };
  }, [road, features, coords, onSelect, lng, lat]);

  useEffect(() => {
    const map = activeMap.current;
    if (!ready || !map) return;
    for (const layer of selectedLayers) if (map.getLayer(layer)) map.setFilter(layer, selectionFilter(selected));
    const shape = segments.find(segment => segment.id === selected)?.wgs84Geometry;
    const selectedCoords = validLine(shape) ? shape.coordinates : undefined;
    if (selectedCoords) fit(map, selectedCoords);
    const refit = () => fit(map, selectedCoords ?? coords, 0);
    map.on('resize', refit);
    return () => { map.off('resize', refit); };
  }, [ready, selected, segments, coords]);

  function showRoute() {
    const map = activeMap.current;
    if (!map) return;
    fit(map, coords);
  }

  return <div className="routeMap">
    <div ref={element} className="routeDrawing" data-segment={selected} data-ready={ready} data-outline-count={features.length}
      role="region" aria-label={isPositionMap ? 'Bản đồ vị trí thiết bị bay' : 'Bản đồ tim tuyến và đoạn đường'}/>
    {ready && !failed && !isPositionMap && <button type="button" className="secondary routeMapReset" onClick={showRoute}>Toàn tuyến</button>}
    {ready && !failed && features.length>0 && <p className="routeMapHint">Viền các đoạn trên bản đồ mang tính minh họa.</p>}
    {failed && <p role="status">{isPositionMap ? 'Không tải được bản đồ. Tọa độ vẫn hiển thị bên trên.' : 'Không tải được bản đồ. Bạn vẫn có thể chọn đoạn theo lý trình.'}</p>}
    {tileError && !failed && <p role="status">Chưa tải được nền bản đồ.</p>}
  </div>;
}
