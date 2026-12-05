import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import * as maplibregl from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import 'maplibre-gl/dist/maplibre-gl.css';
import {Compass, Eye, Layers, RotateCw} from 'lucide-react';
import './RouteMap.scss';
import {validArea, validLine, segmentColors, type Line, type Position, type Segment, type WidthProfile} from '../../Geometry/geometry.api';
import {segmentRing} from '../../core/segmentRing';
import {RoadSurface180Viewer} from './RoadSurface180Viewer';
import {loadProjectSurfaceFrames, type SurfaceFrame} from './surface-frames.api';

maplibregl.setWorkerUrl(workerUrl);

const MAPLIBRE_VECTOR_STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty';
const SATELLITE_TILES = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';

type SegmentShape = NonNullable<Segment['wgs84Geometry']>;
type SegmentFeature = {
  type: 'Feature';
  geometry: SegmentShape;
  properties: {segmentId: string; color: string; outline: 'published' | 'width' | 'none'};
};

const emptySegments: Segment[] = [];
const emptyWidthProfile: WidthProfile[] = [];
const noSelection = '';
const selectedLayers = ['selected', 'selection-outline'];
const interactionLayers = ['target', 'target-line', 'route-hit'];
const selectionFilter = (id: string): maplibregl.FilterSpecification => ['==', ['get', 'segmentId'], id];
const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

let cachedVectorStylePromise: Promise<maplibregl.StyleSpecification | null> | null = null;
function loadVectorStyle(): Promise<maplibregl.StyleSpecification | null> {
  if (!cachedVectorStylePromise) {
    cachedVectorStylePromise = fetch(MAPLIBRE_VECTOR_STYLE_URL)
      .then(res => {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json() as Promise<maplibregl.StyleSpecification>;
      })
      .catch(() => {
        cachedVectorStylePromise = null;
        return null;
      });
  }
  return cachedVectorStylePromise;
}

function shapePositions(shape: SegmentShape): Position[] {
  if (shape.type === 'MultiPolygon') return shape.coordinates.flat(2);
  if (shape.type === 'Polygon') return shape.coordinates.flat();
  return shape.coordinates;
}

function boundsOf(points: Position[]) {
  const bounds = new maplibregl.LngLatBounds(points[0], points[0]);
  for (const point of points) bounds.extend(point);
  return bounds;
}

/** Tính góc phương vị địa lý (0°–360°) dọc theo tuyến (hỗ trợ cả LineString và vòng khép kín Polygon). */
function computeBearing(points: Position[]): number {
  if (points.length < 2) return 0;
  const start = points[0];
  let end = points[points.length - 1];
  // Nếu là vòng khép kín (Polygon: điểm đầu === điểm cuối), chọn điểm xa nhất dọc theo đoạn
  if (Math.hypot(end[0] - start[0], end[1] - start[1]) < 1e-9) {
    let maxDist = -1;
    for (const pt of points) {
      const d = Math.hypot(pt[0] - start[0], pt[1] - start[1]);
      if (d > maxDist) { maxDist = d; end = pt; }
    }
  }
  const [lng1, lat1] = start;
  const [lng2, lat2] = end;
  const r = Math.PI / 180;
  const dLng = (lng2 - lng1) * r;
  const y = Math.sin(dLng) * Math.cos(lat2 * r);
  const x = Math.cos(lat1 * r) * Math.sin(lat2 * r)
    - Math.sin(lat1 * r) * Math.cos(lat2 * r) * Math.cos(dLng);
  return ((Math.atan2(y, x) / r) + 360) % 360;
}

/** Chuẩn hóa độ lệch góc về khoảng [-180, 180]. */
function angleDelta(target: number, base: number): number {
  let d = ((target - base + 540) % 360) - 180;
  if (d < -180) d += 360;
  return d;
}

/** Giới hạn góc xoay trong phạm vi 180° ([-90°, +90°] quanh trục tuyến). */
function clamp180(offsetDeg: number): number {
  return Math.max(-90, Math.min(90, Math.round(offsetDeg)));
}

function normalizeBearing(deg: number): number {
  return ((deg % 360) + 360) % 360;
}

/** Tạo đa giác nón tầm nhìn hướng về phía mặt đường tại tọa độ ảnh AI đang xem. */
function buildFovCone(center: Position, headingDeg: number, radiusMeters = 42, halfAngleDeg = 48): Position[] {
  const [lng, lat] = center;
  const latScale = 1 / 111_320;
  const lngScale = 1 / (111_320 * Math.max(0.2, Math.cos((lat * Math.PI) / 180)));
  const ring: Position[] = [[lng, lat]];
  for (let step = -halfAngleDeg; step <= halfAngleDeg; step += 12) {
    const rad = ((headingDeg + step) * Math.PI) / 180;
    ring.push([
      lng + Math.sin(rad) * radiusMeters * lngScale,
      lat + Math.cos(rad) * radiusMeters * latScale,
    ]);
  }
  ring.push([lng, lat]);
  return ring;
}

function centerOf(points: Position[]): Position {
  const b = boundsOf(points);
  const c = b.getCenter();
  return [c.lng, c.lat];
}

function fit(map: maplibregl.Map, points: Position[], duration = reducedMotion() ? 0 : 280) {
  if (points.length > 1) {
    map.fitBounds(boundsOf(points), {padding: 44, maxZoom: 18, pitch: 0, bearing: 0, duration});
  }
}

function haversineMeters(a: Position, b: Position): number {
  const R = 6_371_000;
  const r = Math.PI / 180;
  const dLat = (b[1] - a[1]) * r;
  const dLng = (b[0] - a[0]) * r;
  const s1 = Math.sin(dLat / 2);
  const s2 = Math.sin(dLng / 2);
  const h = s1 * s1 + Math.cos(a[1] * r) * Math.cos(b[1] * r) * s2 * s2;
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(Math.max(0, 1 - h)));
}

/** Ước lượng lý trình (m) gần nhất của con trỏ chuột chiếu lên tim tuyến. */
function projectStationMeters(point: Position, lineCoords: Position[], baseStationMeters = 0): number | null {
  if (lineCoords.length < 2) return null;
  let acc = 0;
  let bestDist = Infinity;
  let bestStation = 0;
  for (let i = 0; i < lineCoords.length - 1; i++) {
    const a = lineCoords[i];
    const b = lineCoords[i + 1];
    const segLen = haversineMeters(a, b);
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const denom = dx * dx + dy * dy;
    const t = denom > 1e-18 ? Math.max(0, Math.min(1, ((point[0] - a[0]) * dx + (point[1] - a[1]) * dy) / denom)) : 0;
    const proj: Position = [a[0] + t * dx, a[1] + t * dy];
    const d = haversineMeters(point, proj);
    if (d < bestDist) {
      bestDist = d;
      bestStation = acc + t * segLen;
    }
    acc += segLen;
  }
  return bestDist <= 1200 ? Math.round(baseStationMeters + bestStation) : null;
}

function fmtKmStation(meters: number): string {
  const r = Math.round(Math.abs(meters));
  return `${meters < 0 ? '−' : ''}Km ${Math.floor(r / 1000)}+${String(r % 1000).padStart(3, '0')}`;
}

function buildMergedStyle(
  vectorStyle: maplibregl.StyleSpecification | null,
  centerlines: Line[],
  features: SegmentFeature[],
  basemap: 'vector' | 'satellite',
  pavementGeoJson?: {type: 'FeatureCollection'; features: unknown[]},
): maplibregl.StyleSpecification {
  const baseSources = vectorStyle?.sources ?? {};
  const baseLayers = (vectorStyle?.layers ?? [
    {id: 'background', type: 'background', paint: {'background-color': '#efece3'}} as maplibregl.LayerSpecification,
  ]).map(layer => layer);

  const overlaySources: Record<string, maplibregl.SourceSpecification> = {
    satellite: {
      type: 'raster',
      tiles: [SATELLITE_TILES],
      tileSize: 256,
      maxzoom: 19,
      attribution: '© Esri · MapLibre',
    },
    route: {
      type: 'geojson',
      maxzoom: 24,
      tolerance: 0,
      buffer: 128,
      data: {
        type: 'FeatureCollection',
        features: centerlines.map(geometry => ({type: 'Feature', properties: {}, geometry})),
      },
    },
    segments: {
      type: 'geojson',
      maxzoom: 24,
      tolerance: 0,
      buffer: 128,
      data: {type: 'FeatureCollection', features},
    },
    pavement: {
      type: 'geojson',
      maxzoom: 24,
      tolerance: 0,
      buffer: 128,
      data: (pavementGeoJson ?? {type: 'FeatureCollection', features: []}) as maplibregl.GeoJSONSourceSpecification['data'],
    },
    'surface-frames': {
      type: 'geojson',
      data: {type: 'FeatureCollection', features: []},
    },
    'surface-fov': {
      type: 'geojson',
      data: {type: 'FeatureCollection', features: []},
    },
  };

  const overlayLayers: maplibregl.LayerSpecification[] = [
    {
      id: 'satellite',
      type: 'raster',
      source: 'satellite',
      layout: {visibility: basemap === 'satellite' ? 'visible' : 'none'},
    },
    {
      id: 'segments-surface-fill',
      type: 'fill',
      source: 'segments',
      filter: ['==', ['geometry-type'], 'Polygon'],
      paint: {'fill-color': ['get', 'color'], 'fill-opacity': 0.18},
    },
    {
      id: 'selected-surface-fill',
      type: 'fill',
      source: 'segments',
      filter: ['all', ['==', ['geometry-type'], 'Polygon'], ['==', ['get', 'segmentId'], noSelection]],
      paint: {'fill-color': '#c2410c', 'fill-opacity': 0.32},
    },
    {
      id: 'pavement-slabs',
      type: 'fill',
      source: 'pavement',
      filter: ['==', ['geometry-type'], 'Polygon'],
      layout: {visibility: 'none'},
      paint: {'fill-color': '#64748b', 'fill-opacity': 0.22, 'fill-outline-color': '#334155'},
    },
    {
      id: 'pavement-joints',
      type: 'line',
      source: 'pavement',
      filter: ['==', ['geometry-type'], 'LineString'],
      layout: {visibility: 'none'},
      paint: {'line-color': '#1e293b', 'line-width': 1.2, 'line-opacity': 0.75},
    },
    {id: 'segment-halo', type: 'line', source: 'segments', paint: {'line-color': '#0f172a', 'line-width': 3.2, 'line-opacity': 0.55}},
    {id: 'segments', type: 'line', source: 'segments', paint: {'line-color': ['get', 'color'], 'line-width': 2.2}},
    {
      id: 'route-halo',
      type: 'line',
      source: 'route',
      paint: {'line-color': '#0f172a', 'line-width': features.length ? 4.5 : 6.5, 'line-opacity': 0.72},
    },
    {
      id: 'route',
      type: 'line',
      source: 'route',
      paint: {
        'line-color': '#c9a227',
        'line-width': features.length ? 2.2 : 3.2,
        'line-opacity': 0.96,
        'line-dasharray': [3, 2.5],
      },
    },
    {id: 'route-hit', type: 'line', source: 'route', paint: {'line-opacity': 0, 'line-width': 20}},
    {
      id: 'selected',
      type: 'line',
      source: 'segments',
      filter: selectionFilter(noSelection),
      paint: {'line-color': '#fffaf4', 'line-width': 6.5},
    },
    {
      id: 'selection-outline',
      type: 'line',
      source: 'segments',
      filter: selectionFilter(noSelection),
      paint: {'line-color': '#c2410c', 'line-width': 3.5},
    },
    {id: 'target-line', type: 'line', source: 'segments', paint: {'line-opacity': 0, 'line-width': 18}},
    {id: 'target', type: 'fill', source: 'segments', filter: ['==', ['geometry-type'], 'Polygon'], paint: {'fill-opacity': 0}},
    {
      id: 'surface-fov-fill',
      type: 'fill',
      source: 'surface-fov',
      paint: {'fill-color': '#ea580c', 'fill-opacity': 0.24},
    },
    {
      id: 'surface-fov-outline',
      type: 'line',
      source: 'surface-fov',
      paint: {'line-color': '#c2410c', 'line-width': 1.5, 'line-opacity': 0.75},
    },
    {
      id: 'surface-pins',
      type: 'circle',
      source: 'surface-frames',
      paint: {
        'circle-radius': ['case', ['==', ['get', 'active'], true], 8, 5],
        'circle-color': ['case', ['==', ['get', 'active'], true], '#ea580c', '#0f766e'],
        'circle-stroke-color': '#ffffff',
        'circle-stroke-width': 2,
      },
    },
  ];

  return {
    version: 8,
    name: vectorStyle?.name ?? 'RoadGuard-MapLibre-Vector',
    ...(vectorStyle?.glyphs ? {glyphs: vectorStyle.glyphs} : {}),
    ...(vectorStyle?.sprite ? {sprite: vectorStyle.sprite} : {}),
    sources: {...baseSources, ...overlaySources},
    layers: [...baseLayers, ...overlayLayers],
  };
}

export default function RouteMap({
  line, segments = emptySegments, widthProfile = emptyWidthProfile, selected = noSelection, onSelect, position,
  project, surfaceFrames, pavementGeoJson,
}: {
  line?: Line;
  segments?: Segment[];
  widthProfile?: WidthProfile[];
  selected?: string;
  onSelect?: (id: string) => void;
  position?: Position;
  project?: string;
  surfaceFrames?: SurfaceFrame[];
  pavementGeoJson?: {type: 'FeatureCollection'; features: unknown[]};
}) {
  const element = useRef<HTMLDivElement>(null);
  const activeMap = useRef<maplibregl.Map | null>(null);
  const view180Ref = useRef(false);
  const baseBearingRef = useRef(0);
  const clampingRef = useRef(false);

  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [tileError, setTileError] = useState(false);
  const [basemap, setBasemap] = useState<'vector' | 'satellite'>('vector');
  const [showPavement, setShowPavement] = useState(false);
  const [cursorReadout, setCursorReadout] = useState<{lat: number; lng: number; station: number | null} | null>(null);
  const [view180, setView180] = useState(false);
  const [baseBearing, setBaseBearing] = useState(0);
  const [angleOffset, setAngleOffset] = useState(0); // [-90, +90] => tổng cung quan sát 180° từ trên xuống 90°
  const [pitch, setPitch] = useState(0);
  const [loadedFrames, setLoadedFrames] = useState<SurfaceFrame[]>([]);
  const [fallbackVideoHref, setFallbackVideoHref] = useState<string | undefined>();
  const [framesLoading, setFramesLoading] = useState(false);
  const [activeFrameIndex, setActiveFrameIndex] = useState(0);

  const effectiveFrames = surfaceFrames ?? loadedFrames;
  const effectiveFramesRef = useRef<SurfaceFrame[]>(effectiveFrames);
  useEffect(() => { effectiveFramesRef.current = effectiveFrames; }, [effectiveFrames]);

  const lng = position?.[0];
  const lat = position?.[1];
  const isPositionMap = lng !== undefined && lat !== undefined;

  useEffect(() => { view180Ref.current = view180; }, [view180]);
  useEffect(() => { baseBearingRef.current = baseBearing; }, [baseBearing]);

  const features = useMemo(() => segments.flatMap<SegmentFeature>((segment, index) => {
    const shape = segment.wgs84Geometry;
    const properties = {segmentId: segment.id, color: segmentColors[index % segmentColors.length]};
    if (validArea(shape)) return [{type: 'Feature', properties: {...properties, outline: 'published'}, geometry: shape}];
    if (!validLine(shape)) return [];
    const ring = segmentRing(segment, shape, widthProfile);
    const area = ring && {type: 'Polygon' as const, coordinates: [ring]};
    if (validArea(area)) return [{type: 'Feature', properties: {...properties, outline: 'width'}, geometry: area}];
    return [{type: 'Feature', properties: {...properties, outline: 'none'}, geometry: shape}];
  }), [segments, widthProfile]);

  const road = validLine(line) ? line : undefined;
  const centerlines = useMemo(() => road ? [road] : segments.flatMap(({wgs84Geometry}) =>
    validLine(wgs84Geometry) ? [wgs84Geometry] : []), [road, segments]);
  const coords = useMemo(() => [
    ...(road?.coordinates ?? []), ...features.flatMap(feature => shapePositions(feature.geometry)),
  ], [road, features]);
  const outlineCount = features.filter(feature => feature.properties.outline !== 'none').length;

  /** Kích hoạt góc nhìn 180° từ trên nhìn xuống (nadir 90°, pitch = 0) dọc theo tuyến/đoạn đường. */
  const enter180View = useCallback((points: Position[], focusCenter?: Position) => {
    const map = activeMap.current;
    if (!map || points.length < 2) return;
    const heading = computeBearing(points);
    const center = focusCenter ?? centerOf(points);
    setBaseBearing(heading);
    setAngleOffset(0);
    setPitch(0);
    setView180(true);
    baseBearingRef.current = heading;
    view180Ref.current = true;
    map.dragRotate.enable();
    map.touchZoomRotate.enableRotation();
    map.easeTo({
      center,
      zoom: Math.max(map.getZoom(), 17.5),
      pitch: 0,
      bearing: heading,
      duration: reducedMotion() ? 0 : 420,
    });
  }, []);

  /** Thoát góc nhìn 180°, trở về toàn tuyến 2D phẳng. */
  const exit180View = useCallback(() => {
    const map = activeMap.current;
    setView180(false);
    setAngleOffset(0);
    setPitch(0);
    view180Ref.current = false;
    if (!map) return;
    map.dragRotate.disable();
    fit(map, coords);
  }, [coords]);

  useEffect(() => {
    if (!element.current) return;
    let cancelled = false;
    setReady(false);
    setFailed(false);
    setTileError(false);
    if (coords.length < 2 && (lng === undefined || lat === undefined)) return;

    let map: maplibregl.Map | undefined;

    void loadVectorStyle().then(vectorStyle => {
      if (cancelled || !element.current) return;
      if (!vectorStyle) setTileError(true);
      try {
        map = new maplibregl.Map({
          container: element.current,
          ...(coords.length > 1
            ? {bounds: boundsOf(coords), fitBoundsOptions: {padding: 42, maxZoom: 18}}
            : {center: [lng!, lat!], zoom: 17}),
          dragRotate: false,
          pitchWithRotate: true,
          maxPitch: 75,
          attributionControl: false,
          locale: {
            'Map.Title': 'Bản đồ MapLibre',
            'Marker.Title': 'Vị trí thiết bị bay',
            'NavigationControl.ZoomIn': 'Phóng to bản đồ',
            'NavigationControl.ZoomOut': 'Thu nhỏ bản đồ',
            'AttributionControl.ToggleAttribution': 'Hiện nguồn bản đồ',
            'AttributionControl.MapFeedback': 'Góp ý về bản đồ',
          },
          style: buildMergedStyle(vectorStyle, centerlines, features, 'vector', pavementGeoJson),
        });
        activeMap.current = map;
        map.scrollZoom.disable();
        map.addControl(new maplibregl.NavigationControl({showCompass: false}));
        map.addControl(new maplibregl.ScaleControl({maxWidth: 110, unit: 'metric'}), 'bottom-left');
        map.addControl(new maplibregl.AttributionControl({compact: true}));
        if (lng !== undefined && lat !== undefined) {
          new maplibregl.Marker({color: '#c2410c'}).setLngLat([lng, lat]).addTo(map);
        }
        const mapCanvas = map.getCanvas();
        mapCanvas.tabIndex = 0;
        mapCanvas.addEventListener('webglcontextlost', () => setFailed(true));
        mapCanvas.addEventListener('webglcontextrestored', () => setFailed(false));

        const renderedLayer = features.length ? 'segments' : centerlines.length ? 'route' : undefined;
        const markReady = () => {
          if (!map || !map.isStyleLoaded()) return;
          if (renderedLayer && !map.getLayer(renderedLayer)) return;
          if (renderedLayer && map.queryRenderedFeatures({layers: [renderedLayer]}).length === 0) return;
          map.off('render', markReady);
          map.off('load', markReady);
          map.off('idle', markReady);
          setReady(true);
        };
        map.on('render', markReady);
        map.on('load', markReady);
        map.on('idle', markReady);

        map.on('error', event => {
          const src = 'sourceId' in event ? String(event.sourceId) : '';
          if (src && src !== 'route' && src !== 'segments' && src !== 'surface-frames' && src !== 'surface-fov') setTileError(true);
          if (event.error?.message?.includes('Worker failed to load')) setFailed(true);
        });

        // Giới hạn xoay trong phạm vi 180° ([-90°, +90°]) quanh trục tuyến thay vì xoay tự do 360°
        map.on('rotate', () => {
          if (!map || !view180Ref.current || clampingRef.current) return;
          const delta = angleDelta(map.getBearing(), baseBearingRef.current);
          const clamped = clamp180(delta);
          setAngleOffset(clamped);
          if (Math.abs(delta - clamped) > 0.5) {
            clampingRef.current = true;
            map.setBearing(normalizeBearing(baseBearingRef.current + clamped));
            clampingRef.current = false;
          }
        });
        map.on('pitch', () => {
          if (map && view180Ref.current) setPitch(Math.round(map.getPitch()));
        });

        map.on('click', 'surface-pins', event => {
          const hit = event.features?.[0];
          const frameIdx = Number(hit?.properties?.frameIndex);
          if (Number.isInteger(frameIdx) && frameIdx >= 0) {
            setActiveFrameIndex(frameIdx);
            const pt = effectiveFramesRef.current[frameIdx]?.position;
            if (coords.length > 1) enter180View(coords, pt);
            else setView180(true);
          }
        });
        map.on('mouseenter', 'surface-pins', () => { mapCanvas.style.cursor = 'pointer'; });
        map.on('mouseleave', 'surface-pins', () => { mapCanvas.style.cursor = ''; });

        // Nhấp vào đoạn đường hoặc tim tuyến -> chọn đoạn & mở góc nhìn 180° dọc theo tuyến
        map.on('click', interactionLayers, event => {
          if (map?.queryRenderedFeatures(event.point, {layers: ['surface-pins']}).length) return;
          const hit = event.features?.[0];
          const segId = hit?.properties?.segmentId;
          if (typeof segId === 'string') {
            onSelect?.(segId);
            const seg = features.find(f => f.properties.segmentId === segId);
            const segPts = seg ? shapePositions(seg.geometry) : coords;
            enter180View(segPts, [event.lngLat.lng, event.lngLat.lat]);
          } else if (coords.length > 1) {
            enter180View(coords, [event.lngLat.lng, event.lngLat.lat]);
          }
          // Chọn khung ảnh AI có GPS gần điểm vừa nhấp nhất nếu có
          const frames = effectiveFramesRef.current;
          if (frames.length) {
            let nearest = -1;
            let bestDist = Infinity;
            for (let i = 0; i < frames.length; i++) {
              const p = frames[i].position;
              if (!p) continue;
              const d = Math.hypot(p[0] - event.lngLat.lng, p[1] - event.lngLat.lat);
              if (d < bestDist) { bestDist = d; nearest = i; }
            }
            if (nearest >= 0) setActiveFrameIndex(nearest);
          }
        });
        map.on('mouseenter', interactionLayers, () => { mapCanvas.style.cursor = 'pointer'; });
        map.on('mouseleave', interactionLayers, () => { mapCanvas.style.cursor = ''; });

        const baseStation = segments.reduce((min, s) =>
          s.startStationMeters != null && s.startStationMeters < min ? s.startStationMeters : min, Infinity);
        const primaryLine = centerlines[0]?.coordinates ?? [];
        map.on('mousemove', event => {
          const st = projectStationMeters([event.lngLat.lng, event.lngLat.lat], primaryLine, Number.isFinite(baseStation) ? baseStation : 0);
          setCursorReadout({lat: event.lngLat.lat, lng: event.lngLat.lng, station: st});
        });
        map.on('mouseout', () => setCursorReadout(null));
      } catch {
        setFailed(true);
      }
    });

    return () => {
      cancelled = true;
      activeMap.current = null;
      map?.remove();
    };
  }, [centerlines, features, coords, onSelect, lng, lat, enter180View]);

  // Đồng bộ highlight khi chọn đoạn từ danh sách bên phải
  useEffect(() => {
    const map = activeMap.current;
    if (!ready || !map) return;
    for (const layer of selectedLayers) if (map.getLayer(layer)) map.setFilter(layer, selectionFilter(selected));
    if (map.getLayer('selected-surface-fill')) {
      map.setFilter('selected-surface-fill', ['all', ['==', ['geometry-type'], 'Polygon'], ['==', ['get', 'segmentId'], selected]]);
    }
    const shape = features.find(feature => feature.properties.segmentId === selected)?.geometry;
    const selectedCoords = shape && shapePositions(shape);
    if (selectedCoords && selectedCoords.length > 1) {
      if (view180Ref.current) {
        enter180View(selectedCoords);
      } else {
        fit(map, selectedCoords);
      }
    }
    const refit = () => {
      if (!view180Ref.current) fit(map, selectedCoords ?? coords, 0);
    };
    map.on('resize', refit);
    return () => { map.off('resize', refit); };
  }, [ready, selected, features, coords, enter180View]);

  // Chuyển lớp nền Vector MapLibre ↔ Vệ tinh
  useEffect(() => {
    const map = activeMap.current;
    if (!ready || !map) return;
    if (map.getLayer('satellite')) {
      map.setLayoutProperty('satellite', 'visibility', basemap === 'satellite' ? 'visible' : 'none');
    }
  }, [ready, basemap]);

  // Đồng bộ lớp Tấm & Khe bê tông (pavement-layouts)
  useEffect(() => {
    const map = activeMap.current;
    if (!ready || !map) return;
    const src = map.getSource('pavement') as maplibregl.GeoJSONSource | undefined;
    if (src && pavementGeoJson) src.setData(pavementGeoJson as Parameters<maplibregl.GeoJSONSource['setData']>[0]);
    const vis = showPavement && Boolean(pavementGeoJson?.features.length) ? 'visible' : 'none';
    if (map.getLayer('pavement-slabs')) map.setLayoutProperty('pavement-slabs', 'visibility', vis);
    if (map.getLayer('pavement-joints')) map.setLayoutProperty('pavement-joints', 'visibility', vis);
  }, [ready, showPavement, pavementGeoJson]);

  // Tải ảnh bề mặt đường do AI cắt cho dự án khi bật chế độ 180° (hoặc khi có sẵn project)
  useEffect(() => {
    if (surfaceFrames || !project || !view180) return;
    let alive = true;
    setFramesLoading(true);
    void loadProjectSurfaceFrames(project).then(result => {
      if (!alive) return;
      setLoadedFrames(result.frames);
      setFallbackVideoHref(result.fallbackVideoHref);
      setFramesLoading(false);
    }).catch(() => {
      if (alive) setFramesLoading(false);
    });
    return () => { alive = false; };
  }, [project, surfaceFrames, view180]);

  // Chiếu điểm ảnh AI bề mặt lên lớp MapLibre 'surface-frames' và nón hướng nhìn 'surface-fov'
  useEffect(() => {
    const map = activeMap.current;
    if (!ready || !map) return;
    const source = map.getSource('surface-frames') as maplibregl.GeoJSONSource | undefined;
    const fovSource = map.getSource('surface-fov') as maplibregl.GeoJSONSource | undefined;
    if (!source) return;
    let activePos: Position | undefined;
    const pinFeatures = effectiveFrames.flatMap((frame, index) => {
      const pos = frame.position ?? (coords.length > 1
        ? coords[Math.min(coords.length - 1, Math.round((index / Math.max(1, effectiveFrames.length - 1)) * (coords.length - 1)))]
        : undefined);
      if (!pos) return [];
      if (index === activeFrameIndex) activePos = pos;
      return [{
        type: 'Feature' as const,
        geometry: {type: 'Point' as const, coordinates: pos},
        properties: {frameIndex: index, active: index === activeFrameIndex},
      }];
    });
    source.setData({type: 'FeatureCollection', features: pinFeatures});
    if (fovSource) {
      fovSource.setData({
        type: 'FeatureCollection',
        features: view180 && activePos ? [{
          type: 'Feature',
          geometry: {type: 'Polygon', coordinates: [buildFovCone(activePos, normalizeBearing(baseBearing + angleOffset))]},
          properties: {},
        }] : [],
      });
    }
  }, [ready, effectiveFrames, activeFrameIndex, coords, view180, baseBearing, angleOffset]);

  function selectSurfaceFrame(nextIndex: number) {
    setActiveFrameIndex(nextIndex);
    const frame = effectiveFrames[nextIndex];
    const map = activeMap.current;
    if (frame?.position && map) {
      map.easeTo({center: frame.position, zoom: Math.max(map.getZoom(), 17.5), duration: reducedMotion() ? 0 : 280});
    }
  }

  function refreshSurfaceFrames() {
    if (!project) return;
    setFramesLoading(true);
    void loadProjectSurfaceFrames(project, true).then(result => {
      setLoadedFrames(result.frames);
      setFallbackVideoHref(result.fallbackVideoHref);
      setFramesLoading(false);
    }).catch(() => setFramesLoading(false));
  }

  function sweepAngle(nextOffset: number) {
    const map = activeMap.current;
    const clamped = clamp180(nextOffset);
    setAngleOffset(clamped);
    if (!map) return;
    clampingRef.current = true;
    map.easeTo({
      bearing: normalizeBearing(baseBearing + clamped),
      duration: reducedMotion() ? 0 : 140,
    });
    window.setTimeout(() => { clampingRef.current = false; }, 160);
  }

  function flipDirection() {
    const map = activeMap.current;
    const nextBase = normalizeBearing(baseBearing + 180);
    setBaseBearing(nextBase);
    setAngleOffset(0);
    baseBearingRef.current = nextBase;
    if (!map) return;
    clampingRef.current = true;
    map.easeTo({bearing: nextBase, duration: reducedMotion() ? 0 : 350});
    window.setTimeout(() => { clampingRef.current = false; }, 380);
  }

  function togglePitch() {
    const map = activeMap.current;
    const nextPitch = pitch > 10 ? 0 : 60;
    setPitch(nextPitch);
    map?.easeTo({pitch: nextPitch, duration: reducedMotion() ? 0 : 280});
  }

  function toggle180Mode() {
    if (view180) {
      exit180View();
      return;
    }
    const shape = features.find(feature => feature.properties.segmentId === selected)?.geometry;
    const targetPts = shape ? shapePositions(shape) : coords;
    if (targetPts.length > 1) enter180View(targetPts);
  }

  return <div className="routeMap">
    <div className="routeMapCanvasWrap">
      <div ref={element} className="routeDrawing" data-segment={selected} data-ready={ready}
        data-view-mode={view180 ? '180' : '2d'}
        data-bearing-offset={angleOffset}
        data-centerline-count={centerlines.length} data-outline-count={outlineCount}
        role="region" aria-label={isPositionMap ? 'Bản đồ vị trí thiết bị bay' : 'Bản đồ tim tuyến và đoạn đường'}/>

      {ready && !failed && <div className="routeMapControls">
        {!isPositionMap && <button type="button" className="secondary routeMapReset" onClick={exit180View}>Toàn tuyến</button>}
        {(coords.length > 1 || Boolean(project) || Boolean(surfaceFrames?.length)) && <button type="button"
          className={'secondary routeMap180Btn' + (view180 ? ' isActive' : '')}
          aria-pressed={view180} onClick={() => {
            if (view180) { exit180View(); return; }
            if (coords.length > 1) toggle180Mode();
            else setView180(true);
          }}>
          <Eye size={14} aria-hidden="true"/>Góc nhìn 180° (Trên xuống 90°)
        </button>}
        <div className="routeMapLayerSwitch" role="group" aria-label="Lớp nền bản đồ MapLibre">
          <button type="button" aria-pressed={basemap === 'vector'} onClick={() => setBasemap('vector')}>MapLibre Vector</button>
          <button type="button" aria-pressed={basemap === 'satellite'} onClick={() => setBasemap('satellite')}>Vệ tinh</button>
        </div>
        {Boolean(pavementGeoJson?.features.length) && <button type="button"
          className={'secondary routeMap180Btn' + (showPavement ? ' isActive' : '')}
          aria-pressed={showPavement} onClick={() => setShowPavement(v => !v)}>
          <Layers size={14} aria-hidden="true"/>Tấm &amp; Khe bê tông
        </button>}
      </div>}

      {ready && !failed && cursorReadout && <div className="routeMapCursor" aria-hidden="true">
        <span>{cursorReadout.lat.toFixed(6)}, {cursorReadout.lng.toFixed(6)}</span>
        {cursorReadout.station !== null && <strong>{fmtKmStation(cursorReadout.station)}</strong>}
      </div>}

      {ready && !failed && view180 && !isPositionMap && <div className="routeMap180Hud" role="region" aria-label="Điều khiển góc nhìn 180 độ từ trên xuống dọc tuyến">
        <div className="routeMap180Top">
          <span className="routeMap180Label">
            <Compass size={14} aria-hidden="true"/>
            Góc nhìn trên xuống 90° · Xoay 180°: <strong>{angleOffset > 0 ? `+${angleOffset}°` : `${angleOffset}°`}</strong>
          </span>
          <div className="routeMap180Quick">
            <button type="button" onClick={() => sweepAngle(-90)} aria-pressed={angleOffset === -90}>-90°</button>
            <button type="button" onClick={() => sweepAngle(0)} aria-pressed={angleOffset === 0}>0° Dọc tuyến</button>
            <button type="button" onClick={() => sweepAngle(90)} aria-pressed={angleOffset === 90}>+90°</button>
            <button type="button" onClick={flipDirection} title="Đảo hướng nhìn sang đầu tuyến ngược lại">
              <RotateCw size={12} aria-hidden="true"/>Đảo chiều
            </button>
            <button type="button" onClick={togglePitch}>{pitch > 10 ? 'Trên xuống 90°' : 'Nghiêng 3D'}</button>
          </div>
        </div>
        <div className="routeMap180SliderRow">
          <span>-90°</span>
          <input
            type="range"
            min={-90}
            max={90}
            step={1}
            value={angleOffset}
            aria-label="Xoay góc nhìn 180 độ dọc tuyến"
            onChange={e => sweepAngle(Number(e.target.value))}
          />
          <span>+90°</span>
        </div>
      </div>}
    </div>

    {ready && !failed && view180 && (Boolean(project) || Boolean(surfaceFrames)) && <RoadSurface180Viewer
      project={project}
      frames={effectiveFrames}
      loading={framesLoading}
      activeIndex={activeFrameIndex}
      angleOffset={angleOffset}
      fallbackVideoHref={fallbackVideoHref}
      onSelectIndex={selectSurfaceFrame}
      onAngleChange={sweepAngle}
      onRefresh={project ? refreshSurfaceFrames : undefined}
    />}

    {ready && !failed && !isPositionMap && !view180 && coords.length > 1 &&
      <p className="routeMapHint">Nhấp trực tiếp vào tuyến đường, đoạn tuyến hoặc bấm "Góc nhìn 180°" để xem bề mặt đường từ ảnh AI cắt (MapLibre Vector).</p>}
    {ready && !failed && features.some(feature => feature.properties.outline === 'width') &&
      <p className="routeMapHint">Viền dựng theo tim tuyến và bề rộng đã xác nhận mang tính minh họa.</p>}
    {ready && !failed && features.length > outlineCount &&
      <p className="routeMapHint">Thiếu bề rộng đã xác nhận để vẽ viền cho một số đoạn. Các đoạn này hiển thị bằng tim tuyến.</p>}
    {failed && <p role="status">{isPositionMap ? 'Không tải được bản đồ. Tọa độ vẫn hiển thị bên trên.' : 'Không tải được bản đồ. Bạn vẫn có thể chọn đoạn theo lý trình.'}</p>}
    {tileError && !failed && <p role="status">Chưa tải được nền bản đồ.</p>}
  </div>;
}
