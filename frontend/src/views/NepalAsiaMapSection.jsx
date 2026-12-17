/**
 * =============================================================================
 * VIEW COMPONENT: Central Position & Original 3D Nepal Map
 * =============================================================================
 *
 * Interactive 3D extruded relief map of Nepal (official 7-province & outer
 * national boundary) centered on LD Cloud Core in Bishalnagar, Kathmandu
 * (27.7172°N, 85.3240°E). Every city & POP sits at its exact geographic
 * coordinates strictly inside Nepal with synchronized 3D fiber-arc and
 * exact-location radar animations.
 */

'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  EXTRA_NEPAL_CITIES,
  LDCLOUD_FACILITY_FACTS,
  MAP_HOME,
  NEPAL_BOUNDS,
  NEPAL_MAP_SITES,
  NEPAL_OUTER_BORDER,
  NEPAL_PROVINCES,
} from '@/models/asiaMapData';
import { SplitWords } from '@/views/BrandIcons';

const D2R = Math.PI / 180;
const COS_LAT = Math.cos(NEPAL_BOUNDS.centerLat * D2R);
const SLAB_BOTTOM = -0.26;
const SLAB_TOP = 0.0;
const CAM_DIST = 11.5;

function geoToMapXY(lon, lat) {
  return [
    (lon - NEPAL_BOUNDS.centerLon) * COS_LAT,
    lat - NEPAL_BOUNDS.centerLat,
  ];
}

function pointInPoly(x, y, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0];
    const yi = poly[i][1];
    const xj = poly[j][0];
    const yj = poly[j][1];
    const intersect =
      yi > y !== yj > y &&
      x < ((xj - xi) * (y - yi)) / (yj - yi || 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

// Pre-build 3D Nepal geometry once at module load
const NEPAL_3D_GEO = (() => {
  let area = 0;
  for (let i = 0; i < NEPAL_OUTER_BORDER.length; i++) {
    const [x1, y1] = NEPAL_OUTER_BORDER[i];
    const [x2, y2] = NEPAL_OUTER_BORDER[(i + 1) % NEPAL_OUTER_BORDER.length];
    area += x1 * y2 - x2 * y1;
  }
  const orderedOuter =
    area >= 0 ? NEPAL_OUTER_BORDER : [...NEPAL_OUTER_BORDER].reverse();

  const outerXY = orderedOuter.map(([lon, lat]) => geoToMapXY(lon, lat));

  const sideEdges = outerXY.map((a, i) => {
    const b = outerXY[(i + 1) % outerXY.length];
    const ex = b[0] - a[0];
    const ey = b[1] - a[1];
    const len = Math.hypot(ex, ey) || 1;
    return {
      a,
      b,
      midX: (a[0] + b[0]) * 0.5,
      midY: (a[1] + b[1]) * 0.5,
      nx: ey / len,
      ny: -ex / len,
    };
  });

  const provinces = NEPAL_PROVINCES.map((prov) => ({
    ...prov,
    pts: prov.ring.map(([lon, lat]) => geoToMapXY(lon, lat)),
  }));

  // Interior dot-matrix topographic relief points strictly inside Nepal
  const terrainDots = [];
  for (let lon = 80.05; lon <= 88.22; lon += 0.115) {
    for (let lat = 26.35; lat <= 30.45; lat += 0.095) {
      if (pointInPoly(lon, lat, NEPAL_OUTER_BORDER)) {
        const [mx, my] = geoToMapXY(lon, lat);
        const northRatio = Math.max(0, Math.min(1, (lat - 26.4) / 3.9));
        terrainDots.push({
          mx,
          my,
          mz: SLAB_TOP + northRatio * 0.08,
          northRatio,
        });
      }
    }
  }

  return { outerXY, sideEdges, provinces, terrainDots };
})();

const HOME_XY = geoToMapXY(MAP_HOME.lon, MAP_HOME.lat);

function buildSiteWithArc(site, idx) {
  const [tx, ty] = geoToMapXY(site.lon, site.lat);
  const dx = tx - HOME_XY[0];
  const dy = ty - HOME_XY[1];
  const dist = Math.hypot(dx, dy);
  const lift = Math.min(0.68, Math.max(0.24, dist * 0.2));
  const arcPts = [];
  const steps = 40;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    arcPts.push([
      HOME_XY[0] + dx * t,
      HOME_XY[1] + dy * t,
      SLAB_TOP + lift * Math.sin(Math.PI * t),
    ]);
  }
  return {
    ...site,
    mx: tx,
    my: ty,
    arcPts,
    phase: (idx * 0.19) % 1,
    speed: Math.round(2100 + dist * 240),
  };
}

function matchSiteForRoute(row, sites) {
  if (!row) return null;
  if (row.siteId) {
    if (row.siteId === MAP_HOME.id) return MAP_HOME.id;
    if (sites.some((s) => s.id === row.siteId)) return row.siteId;
  }
  const text = String(row.city || '').toLowerCase();
  if (text.includes('kathmandu') || text.includes('bgp core')) {
    return MAP_HOME.id;
  }
  for (const s of sites) {
    if (text.includes(s.id) || text.includes(s.name.toLowerCase())) {
      return s.id;
    }
  }
  return null;
}

export default function NepalAsiaMapSection({
  motionPaused = false,
  suspended = false,
  isAdmin = false,
  routes = [],
  hasRoutesChanges = false,
  onAddRoute,
  onEditRoute,
  onDeleteRoute,
  onResetRoutes,
}) {
  const canvasRef = useRef(null);
  const motionPausedRef = useRef(motionPaused || suspended);
  const activeSiteRef = useRef(null);
  const [hoveredSiteId, setHoveredSiteId] = useState(null);
  const [selectedSiteId, setSelectedSiteId] = useState(null);

  const activeFocusId = hoveredSiteId || selectedSiteId;

  // Combine core Nepal POPs + any extra recognized Nepal cities added in custom routes
  const activeSites = useMemo(() => {
    const base = [...NEPAL_MAP_SITES];
    const existingIds = new Set(base.map((s) => s.id));
    for (const row of routes) {
      if (row.siteId && (row.siteId === MAP_HOME.id || existingIds.has(row.siteId))) {
        continue;
      }
      const text = String(row.city || '').toLowerCase();
      for (const extra of EXTRA_NEPAL_CITIES) {
        if (
          !existingIds.has(extra.id) &&
          extra.keywords.some((kw) => text.includes(kw))
        ) {
          existingIds.add(extra.id);
          base.push({
            ...extra,
            latency: row.distance || '12–18 ms',
            upstream: Boolean(row.upstream),
          });
        }
      }
    }
    return base.map((s, idx) => buildSiteWithArc(s, idx));
  }, [routes]);

  const activeSitesRef = useRef(activeSites);
  useEffect(() => {
    activeSitesRef.current = activeSites;
  }, [activeSites]);

  useEffect(() => {
    motionPausedRef.current = motionPaused || suspended;
  }, [motionPaused, suspended]);

  useEffect(() => {
    activeSiteRef.current = activeFocusId;
  }, [activeFocusId]);

  function toggleSiteSelection(id) {
    setSelectedSiteId((curr) => (curr === id ? null : id));
  }

  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return undefined;
    const ctx = cv.getContext('2d');
    if (!ctx) return undefined;

    let yaw = -6.5;
    let pitch = 38.0;
    let W = 0;
    let H = 0;
    let S = 1;
    let cx = 0;
    let cy = 0;
    let dpr = 1;
    let drag = null;
    let vyaw = 0;
    let lastUser = -1e9;
    let onScreen = true;
    let rafId = 0;
    let lastPinScreenCoords = [];

    const still =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    function size() {
      const r = cv.getBoundingClientRect();
      dpr = Math.min(2, window.devicePixelRatio || 1);
      W = r.width;
      H = r.height;
      cv.width = Math.max(1, Math.floor(W * dpr));
      cv.height = Math.max(1, Math.floor(H * dpr));
      S = Math.min(W * 0.118, H * 0.185);
      cx = W * 0.495;
      cy = H * 0.49;
    }

    const resizeObs = new ResizeObserver(size);
    resizeObs.observe(cv);
    size();

    const visObs = new IntersectionObserver((entries) => {
      onScreen = entries[0]?.isIntersecting ?? true;
    });
    visObs.observe(cv);

    function createProjector(curYaw, curPitch) {
      const a = curYaw * D2R;
      const p = curPitch * D2R;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const cp = Math.cos(p);
      const sp = Math.sin(p);

      return function project(mx, my, mz = 0) {
        const x1 = mx * ca - my * sa;
        const y1 = mx * sa + my * ca;
        const y2 = y1 * cp + mz * sp;
        const depth = -y1 * sp + mz * cp;
        const k = CAM_DIST / (CAM_DIST - depth);
        return [cx + x1 * S * k, cy - y2 * S * k, depth, k, x1, y1];
      };
    }

    function drawPolygon(pts, project, zVal) {
      ctx.beginPath();
      for (let i = 0; i < pts.length; i++) {
        const p = project(pts[i][0], pts[i][1], zVal);
        if (i === 0) ctx.moveTo(p[0], p[1]);
        else ctx.lineTo(p[0], p[1]);
      }
      ctx.closePath();
    }

    function drawTiltedRing(mx, my, zVal, radiusDeg, project) {
      ctx.beginPath();
      const segs = 24;
      for (let i = 0; i <= segs; i++) {
        const ang = (i / segs) * Math.PI * 2;
        const p = project(
          mx + Math.cos(ang) * radiusDeg,
          my + Math.sin(ang) * radiusDeg,
          zVal
        );
        if (i === 0) ctx.moveTo(p[0], p[1]);
        else ctx.lineTo(p[0], p[1]);
      }
      ctx.closePath();
    }

    function drawFrame(t) {
      if (!W || !H || !S) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);

      const paused = still || motionPausedRef.current;
      const animT = paused ? 0 : t;
      const sites = activeSitesRef.current;
      const highlightedId = activeSiteRef.current;
      const project = createProjector(yaw, pitch);

      // 1. Subtle 3D tilted coordinate base grid under Nepal only
      ctx.lineWidth = 0.7;
      ctx.strokeStyle = 'rgba(104, 227, 224, 0.08)';
      const [gMinX, gMinY] = geoToMapXY(79.7, 26.0);
      const [gMaxX, gMaxY] = geoToMapXY(88.6, 30.8);
      for (let gx = 80; gx <= 88; gx += 1) {
        const [xMap] = geoToMapXY(gx, NEPAL_BOUNDS.centerLat);
        const p1 = project(xMap, gMinY, SLAB_BOTTOM - 0.1);
        const p2 = project(xMap, gMaxY, SLAB_BOTTOM - 0.1);
        ctx.beginPath();
        ctx.moveTo(p1[0], p1[1]);
        ctx.lineTo(p2[0], p2[1]);
        ctx.stroke();
      }
      for (let gy = 26.5; gy <= 30.5; gy += 1) {
        const [, yMap] = geoToMapXY(NEPAL_BOUNDS.centerLon, gy);
        const p1 = project(gMinX, yMap, SLAB_BOTTOM - 0.1);
        const p2 = project(gMaxX, yMap, SLAB_BOTTOM - 0.1);
        ctx.beginPath();
        ctx.moveTo(p1[0], p1[1]);
        ctx.lineTo(p2[0], p2[1]);
        ctx.stroke();
      }

      // 2. Floating 3D drop shadow of Nepal on the base plane
      drawPolygon(NEPAL_3D_GEO.outerXY, project, SLAB_BOTTOM - 0.11);
      ctx.fillStyle = 'rgba(2, 8, 15, 0.72)';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = 'rgba(104, 227, 224, 0.16)';
      ctx.stroke();

      // 3. 3D Extruded Side Walls of Nepal (sorted back-to-front by camera depth)
      const a = yaw * D2R;
      const pRad = pitch * D2R;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const sp = Math.sin(pRad);

      const wallList = NEPAL_3D_GEO.sideEdges.map((edge) => {
        const y1 = edge.midX * sa + edge.midY * ca;
        const depth = -y1 * sp;
        const nX1 = edge.nx * ca - edge.ny * sa;
        const nY1 = edge.nx * sa + edge.ny * ca;
        const shade = Math.max(0, Math.min(1, 0.48 + nX1 * 0.25 - nY1 * 0.42));
        return { edge, depth, shade };
      });
      wallList.sort((u, v) => u.depth - v.depth);

      for (const { edge, shade } of wallList) {
        const topA = project(edge.a[0], edge.a[1], SLAB_TOP);
        const topB = project(edge.b[0], edge.b[1], SLAB_TOP);
        const botB = project(edge.b[0], edge.b[1], SLAB_BOTTOM);
        const botA = project(edge.a[0], edge.a[1], SLAB_BOTTOM);

        const r = Math.round(11 + shade * 16);
        const g = Math.round(32 + shade * 38);
        const b = Math.round(48 + shade * 46);
        ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
        ctx.strokeStyle = `rgba(104, 227, 224, ${0.06 + shade * 0.14})`;
        ctx.lineWidth = 0.6;
        ctx.beginPath();
        ctx.moveTo(topA[0], topA[1]);
        ctx.lineTo(topB[0], topB[1]);
        ctx.lineTo(botB[0], botB[1]);
        ctx.lineTo(botA[0], botA[1]);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // 4. Official 7 Provinces on Top Surface of Nepal
      const provinceFills = {
        NP01: '#12364a', // Koshi
        NP02: '#133d4a', // Madhesh (Janakpur / Birgunj)
        NP03: '#184a5b', // Bagmati (Kathmandu Core)
        NP04: '#153e52', // Gandaki (Pokhara)
        NP05: '#12384c', // Lumbini (Butwal / Nepalgunj)
        NP06: '#103144', // Karnali
        NP07: '#113448', // Sudurpashchim
      };

      for (const prov of NEPAL_3D_GEO.provinces) {
        drawPolygon(prov.pts, project, SLAB_TOP);
        ctx.fillStyle = provinceFills[prov.code] || '#12364a';
        ctx.fill();
        ctx.lineWidth = 0.95;
        ctx.strokeStyle =
          prov.code === 'NP03'
            ? 'rgba(219, 255, 128, 0.42)'
            : 'rgba(104, 227, 224, 0.30)';
        ctx.stroke();
      }

      // 5. Dot-matrix topographic relief strictly inside Nepal
      for (const dot of NEPAL_3D_GEO.terrainDots) {
        const dp = project(dot.mx, dot.my, dot.mz);
        const sz = (1.05 + dot.northRatio * 0.65) * dp[3];
        ctx.fillStyle =
          dot.northRatio > 0.68
            ? 'rgba(104, 227, 224, 0.34)'
            : dot.northRatio > 0.35
              ? 'rgba(130, 212, 206, 0.22)'
              : 'rgba(219, 255, 128, 0.16)';
        ctx.fillRect(dp[0] - sz * 0.5, dp[1] - sz * 0.5, sz, sz);
      }

      // 6. Crisp glowing outer Nepal border rim
      drawPolygon(NEPAL_3D_GEO.outerXY, project, SLAB_TOP);
      ctx.lineWidth = 2.0;
      ctx.strokeStyle = 'rgba(219, 255, 128, 0.85)';
      ctx.stroke();

      // 7. 3D Elevated Fiber Arcs & Comet-Tail Pulses strictly inside Nepal
      for (const site of sites) {
        const isHighlighted = highlightedId === site.id;
        const dimOthers = Boolean(
          highlightedId && highlightedId !== MAP_HOME.id && !isHighlighted
        );
        const pp = site.arcPts.map((pt) => project(pt[0], pt[1], pt[2]));

        // Subtle shadow ribbon on Nepal's map surface below the 3D arc
        ctx.beginPath();
        for (let i = 0; i < site.arcPts.length; i++) {
          const spPt = project(
            site.arcPts[i][0],
            site.arcPts[i][1],
            SLAB_TOP + 0.004
          );
          if (i === 0) ctx.moveTo(spPt[0], spPt[1]);
          else ctx.lineTo(spPt[0], spPt[1]);
        }
        ctx.lineWidth = isHighlighted ? 1.5 : 0.8;
        ctx.strokeStyle = isHighlighted
          ? 'rgba(219, 255, 128, 0.25)'
          : 'rgba(7, 17, 30, 0.42)';
        ctx.stroke();

        // Main 3D elevated arc
        ctx.beginPath();
        for (let i = 0; i < pp.length; i++) {
          if (i === 0) ctx.moveTo(pp[i][0], pp[i][1]);
          else ctx.lineTo(pp[i][0], pp[i][1]);
        }
        ctx.lineWidth = isHighlighted ? 2.4 : 1.45;
        ctx.strokeStyle = isHighlighted
          ? 'rgba(219, 255, 128, 0.96)'
          : dimOthers
            ? 'rgba(104, 227, 224, 0.25)'
            : 'rgba(104, 227, 224, 0.72)';
        ctx.stroke();

        // Traveling comet-tail pulse from Kathmandu Core -> Exact City Location
        const k = (animT / site.speed + site.phase) % 1;
        const maxSeg = pp.length - 1;

        for (let step = 5; step >= 1; step -= 1) {
          const tk = k - step * 0.022;
          if (tk < 0 || tk > 1) continue;
          const tf = tk * maxSeg;
          const ti0 = Math.floor(tf);
          const tp0 = pp[ti0];
          const tp1 = pp[Math.min(maxSeg, ti0 + 1)];
          const tfr = tf - ti0;
          const tx = tp0[0] + (tp1[0] - tp0[0]) * tfr;
          const ty = tp0[1] + (tp1[1] - tp0[1]) * tfr;
          ctx.globalAlpha = (6 - step) * (dimOthers ? 0.06 : 0.15);
          ctx.fillStyle = isHighlighted ? '#dbff80' : '#68e3e0';
          ctx.beginPath();
          ctx.arc(tx, ty, (2.6 - step * 0.3) * tp0[3], 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;

        const f = k * maxSeg;
        const i0 = Math.floor(f);
        const p0 = pp[i0];
        const p1 = pp[Math.min(maxSeg, i0 + 1)];
        const fr = f - i0;
        const px = p0[0] + (p1[0] - p0[0]) * fr;
        const py = p0[1] + (p1[1] - p0[1]) * fr;

        const glowR = (isHighlighted ? 11 : 8) * p0[3];
        const gg = ctx.createRadialGradient(px, py, 0, px, py, glowR);
        gg.addColorStop(
          0,
          isHighlighted ? 'rgba(219, 255, 128, 1)' : 'rgba(219, 255, 128, 0.92)'
        );
        gg.addColorStop(1, 'rgba(219, 255, 128, 0)');
        ctx.fillStyle = gg;
        ctx.beginPath();
        ctx.arc(px, py, glowR, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(px, py, 2.0 * p0[3], 0, Math.PI * 2);
        ctx.fill();

        // Exact-location arrival burst ring when pulse lands at the city
        const arrivalPhase = k > 0.78 ? (k - 0.78) / 0.22 : (k + 0.22) * 0.45;
        if (arrivalPhase >= 0 && arrivalPhase <= 1) {
          const ringRadius = 0.05 + arrivalPhase * (isHighlighted ? 0.26 : 0.19);
          drawTiltedRing(site.mx, site.my, SLAB_TOP + 0.008, ringRadius, project);
          ctx.strokeStyle = isHighlighted
            ? `rgba(219, 255, 128, ${(1 - arrivalPhase) * 0.92})`
            : `rgba(104, 227, 224, ${(1 - arrivalPhase) * (dimOthers ? 0.25 : 0.65)})`;
          ctx.lineWidth = isHighlighted ? 1.7 : 1.15;
          ctx.stroke();
        }
      }

      // 8. Exact Site Pins + Clean Borderless Haloed Labels Tightly Beside Dots
      const sortedSites = sites
        .map((site) => {
          const base = project(site.mx, site.my, SLAB_TOP + 0.01);
          const top = project(site.mx, site.my, SLAB_TOP + 0.055);
          return { site, base, top, depth: base[2] };
        })
        .sort((u, v) => u.depth - v.depth);

      const hitPins = [];
      const boxes = [];
      const homeBase = project(HOME_XY[0], HOME_XY[1], SLAB_TOP + 0.01);
      const homeTop = project(HOME_XY[0], HOME_XY[1], SLAB_TOP + 0.095);
      hitPins.push({ id: MAP_HOME.id, x: homeBase[0], y: homeBase[1] });
      boxes.push({
        owner: MAP_HOME.id,
        rect: [homeTop[0] - 46, homeTop[1] - 24, 92, 18],
      });
      boxes.push({
        owner: MAP_HOME.id,
        rect: [homeTop[0] - 8, homeTop[1] - 8, 16, Math.max(16, homeBase[1] - homeTop[1] + 10)],
      });
      for (const { site, top } of sortedSites) {
        boxes.push({
          owner: site.id,
          isDot: true,
          rect: [top[0] - 4.5, top[1] - 4.5, 9, 9],
        });
      }

      const offsetScale = Math.max(0.85, Math.min(1.0, S / 66));
      const fontSize = Math.max(9.5, Math.min(12.5, S * 0.16));
      ctx.font = `700 ${fontSize}px SFMono-Regular, Consolas, monospace`;
      ctx.textBaseline = 'middle';

      for (const { site, base, top } of sortedSites) {
        const isHighlighted = highlightedId === site.id;
        hitPins.push({ id: site.id, x: base[0], y: base[1] });

        // 3D pin stem
        ctx.beginPath();
        ctx.moveTo(base[0], base[1]);
        ctx.lineTo(top[0], top[1]);
        ctx.lineWidth = isHighlighted ? 2.2 : 1.5;
        ctx.strokeStyle = isHighlighted ? '#dbff80' : '#68e3e0';
        ctx.stroke();

        // Ground shadow ring at exact coordinate
        drawTiltedRing(site.mx, site.my, SLAB_TOP + 0.005, 0.06, project);
        ctx.fillStyle = isHighlighted
          ? 'rgba(219, 255, 128, 0.38)'
          : 'rgba(104, 227, 224, 0.25)';
        ctx.fill();

        // Pin head right over exact location
        const pinR = (isHighlighted ? 4.8 : 3.5) * top[3];
        ctx.fillStyle = isHighlighted ? '#dbff80' : '#ffffff';
        ctx.beginPath();
        ctx.arc(top[0], top[1], pinR, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = '#07111e';
        ctx.stroke();

        // Clean borderless haloed city name tightly anchored to the white dot
        const tw = ctx.measureText(site.name).width;
        const baseDx = (site.dx ?? 8) * offsetScale;
        const baseDy = (site.dy ?? -10) * offsetScale;
        const candidates = [
          [baseDx, baseDy, site.align || 'start'],
          [0, -11 * offsetScale, 'center'],
          [0, 11 * offsetScale, 'center'],
          [-8 * offsetScale, 6 * offsetScale, 'end'],
          [8 * offsetScale, 6 * offsetScale, 'start'],
          [-8 * offsetScale, -8 * offsetScale, 'end'],
          [8 * offsetScale, -8 * offsetScale, 'start'],
        ];

        let chosen = candidates[0];
        let foundCleanSpot = false;

        for (const cand of candidates) {
          const cxTry = top[0] + cand[0];
          const cyTry = top[1] + cand[1];
          const lxTry =
            cand[2] === 'end'
              ? cxTry - tw
              : cand[2] === 'center'
                ? cxTry - tw * 0.5
                : cxTry;
          const outOfBounds =
            lxTry < 4 ||
            lxTry + tw > W - 4 ||
            cyTry - fontSize * 0.5 < 4 ||
            cyTry + fontSize * 0.5 > H - 4;
          const collides = boxes.some((b) => {
            const pad = b.owner === site.id && b.isDot ? 0 : 1.5;
            return (
              lxTry - pad < b.rect[0] + b.rect[2] &&
              lxTry + tw + pad > b.rect[0] &&
              cyTry - fontSize * 0.5 - pad < b.rect[1] + b.rect[3] &&
              cyTry + fontSize * 0.5 + pad > b.rect[1]
            );
          });
          if (!outOfBounds && !collides) {
            chosen = cand;
            foundCleanSpot = true;
            break;
          }
        }

        if (!foundCleanSpot && !isHighlighted) continue;

        const tx = top[0] + chosen[0];
        const ty = top[1] + chosen[1];
        const align = chosen[2];
        const lx =
          align === 'end' ? tx - tw : align === 'center' ? tx - tw * 0.5 : tx;

        boxes.push({
          owner: site.id,
          rect: [lx - 1.5, ty - fontSize * 0.5 - 1.5, tw + 3, fontSize + 3],
        });

        ctx.lineWidth = 0.9;
        ctx.strokeStyle = isHighlighted
          ? 'rgba(219, 255, 128, 0.85)'
          : 'rgba(104, 227, 224, 0.52)';
        ctx.beginPath();
        ctx.moveTo(top[0], top[1]);
        ctx.lineTo(top[0] + chosen[0] * 0.72, top[1] + chosen[1] * 0.72);
        ctx.stroke();

        ctx.textAlign = align;
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = 'rgba(7, 17, 30, 0.94)';
        ctx.strokeText(site.name, tx, ty);
        ctx.fillStyle = isHighlighted ? '#dbff80' : '#e6f2f6';
        ctx.fillText(site.name, tx, ty);
      }

      // 9. Kathmandu LD Cloud Core Pulsing 3D Beacon
      const pu = (animT % 2200) / 2200;
      for (const off of [0, 0.5]) {
        const q = (pu + off) % 1;
        drawTiltedRing(
          HOME_XY[0],
          HOME_XY[1],
          SLAB_TOP + 0.012,
          0.06 + q * 0.36,
          project
        );
        ctx.strokeStyle = `rgba(219, 255, 128, ${(1 - q) * 0.95})`;
        ctx.lineWidth = 1.9;
        ctx.stroke();
      }

      // Core vertical pillar
      ctx.beginPath();
      ctx.moveTo(homeBase[0], homeBase[1]);
      ctx.lineTo(homeTop[0], homeTop[1]);
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = '#dbff80';
      ctx.stroke();

      ctx.fillStyle = '#dbff80';
      ctx.beginPath();
      ctx.arc(homeTop[0], homeTop[1], 5.4 * homeTop[3], 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#07111e';
      ctx.stroke();

      ctx.font = `800 ${Math.max(10.5, S * 0.175)}px var(--font-manrope), sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(7, 17, 30, 0.95)';
      ctx.strokeText(MAP_HOME.shortName, homeTop[0], homeTop[1] - 13);
      ctx.fillStyle = '#dbff80';
      ctx.fillText(MAP_HOME.shortName, homeTop[0], homeTop[1] - 13);

      lastPinScreenCoords = hitPins;
    }

    function hitTestPin(clientX, clientY, maxRadius = 22) {
      const rect = cv.getBoundingClientRect();
      const x = clientX - rect.left;
      const y = clientY - rect.top;
      let bestId = null;
      let bestDist = maxRadius;
      for (const pin of lastPinScreenCoords) {
        const d = Math.hypot(pin.x - x, pin.y - y);
        if (d < bestDist) {
          bestDist = d;
          bestId = pin.id;
        }
      }
      return bestId;
    }

    function updateHover(clientX, clientY) {
      const bestId = hitTestPin(clientX, clientY, 22);
      if (bestId !== activeSiteRef.current) {
        setHoveredSiteId(bestId);
      }
      cv.style.cursor = drag ? 'grabbing' : bestId ? 'pointer' : 'grab';
    }

    function onPointerDown(e) {
      drag = { x: e.clientX, y: e.clientY, yaw, pitch, moved: 0 };
      vyaw = 0;
      try {
        cv.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if pointer capture isn't supported
      }
      cv.classList.add('grab');
    }

    function onPointerMove(e) {
      if (!drag) {
        if (e.pointerType === 'mouse') {
          updateHover(e.clientX, e.clientY);
        }
        return;
      }
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      drag.moved = Math.max(drag.moved, Math.hypot(dx, dy));
      const nextYaw = Math.max(-42, Math.min(42, drag.yaw + dx * 0.22));
      vyaw = nextYaw - yaw;
      yaw = nextYaw;
      pitch = Math.max(16, Math.min(62, drag.pitch + dy * 0.22));
      if (still || motionPausedRef.current) drawFrame(0);
    }

    function onPointerUp(e) {
      if (!drag) return;
      const wasTap = drag.moved < 6;
      drag = null;
      lastUser = performance.now();
      cv.classList.remove('grab');
      if (wasTap) {
        const tappedId = hitTestPin(e.clientX, e.clientY, 26);
        if (tappedId) {
          toggleSiteSelection(tappedId);
        }
      }
    }

    function onPointerLeave() {
      if (!drag) {
        setHoveredSiteId(null);
      }
    }

    cv.addEventListener('pointerdown', onPointerDown);
    cv.addEventListener('pointermove', onPointerMove);
    cv.addEventListener('pointerup', onPointerUp);
    cv.addEventListener('pointercancel', onPointerUp);
    cv.addEventListener('pointerleave', onPointerLeave);

    function loop(t) {
      rafId = requestAnimationFrame(loop);
      if (!onScreen || document.hidden || motionPausedRef.current) return;
      if (!drag && !still) {
        if (Math.abs(vyaw) > 0.01) {
          yaw = Math.max(-42, Math.min(42, yaw + vyaw));
          vyaw *= 0.92;
        } else if (t - lastUser > 3200) {
          const targetYaw = -6.5 + 6.5 * Math.sin(t / 4600);
          const targetPitch = 38.0 + 2.6 * Math.cos(t / 6200);
          yaw += (targetYaw - yaw) * 0.025;
          pitch += (targetPitch - pitch) * 0.025;
        }
      }
      drawFrame(t);
    }

    drawFrame(0);
    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObs.disconnect();
      visObs.disconnect();
      cv.removeEventListener('pointerdown', onPointerDown);
      cv.removeEventListener('pointermove', onPointerMove);
      cv.removeEventListener('pointerup', onPointerUp);
      cv.removeEventListener('pointercancel', onPointerUp);
      cv.removeEventListener('pointerleave', onPointerLeave);
    };
  }, []);

  return (
    <section id="position" className="section light position-section">
      <div className="wrap">
        <div className="position-header" data-reveal="up">
          <div className="kicker">CENTRAL POSITION · LD CLOUD CORE (NEPAL)</div>
          <h2 className="reveal-heading">
            <SplitWords text="Kathmandu — Nepal-first cloud & mirror core." />
          </h2>
        </div>

        <div className="pos-grid">
          <div>
            <p className="pos-body" data-reveal="up">
              Hosted inside LD Cloud Core in Bishalnagar, Kathmandu — keeping
              traffic inside Nepal with carrier-neutral, BGP-ready multi-ISP
              peering, 10G/40G capable uplinks, and IPv4/IPv6 dual-stack routing.
              Packages arrive in 12–18ms average domestic latency under a 99.99%
              Uptime SLA without crossing overseas hops.
            </p>

            {/* Authentic Infrastructure Facts from https://ldcloudnp.com/ */}
            <div
              className="ldcloud-facts-grid"
              data-reveal="up"
              style={{ '--reveal-delay': '60ms' }}
            >
              {LDCLOUD_FACILITY_FACTS.map((fact, idx) => (
                <div
                  key={fact.label}
                  className="ldcloud-fact-chip"
                  style={{ '--fact-idx': idx }}
                >
                  <span className="ldcloud-fact-label">{fact.label}</span>
                  <strong className="ldcloud-fact-value">{fact.value}</strong>
                </div>
              ))}
            </div>

            {isAdmin ? (
              <div className="admin-routes-bar">
                <span className="admin-sub-label">ADMIN · NEPAL ROUTES TABLE</span>
                <div className="admin-routes-btns">
                  {hasRoutesChanges ? (
                    <button
                      type="button"
                      className="table-action-btn"
                      onClick={onResetRoutes}
                    >
                      Reset routes
                    </button>
                  ) : null}
                  <button
                    type="button"
                    className="table-action-btn edit"
                    onClick={onAddRoute}
                  >
                    + Add Route
                  </button>
                </div>
              </div>
            ) : null}

            <div className="dist-list">
              {routes.map((row, idx) => {
                const matchedId = matchSiteForRoute(row, activeSites);
                const isHighlighted = Boolean(matchedId && activeFocusId === matchedId);
                const isPinned = Boolean(matchedId && selectedSiteId === matchedId);

                return (
                  <div
                    key={row.id || row.city}
                    className={`dist-row${row.upstream ? ' up' : ''}${
                      matchedId ? ' is-interactive' : ''
                    }${isPinned ? ' is-selected' : ''}`}
                    data-highlighted={isHighlighted ? 'true' : undefined}
                    data-reveal="up"
                    style={{ '--reveal-delay': `${idx * 55}ms` }}
                    role={matchedId ? 'button' : undefined}
                    tabIndex={matchedId ? 0 : undefined}
                    aria-pressed={matchedId ? isPinned : undefined}
                    onClick={() => {
                      if (matchedId) toggleSiteSelection(matchedId);
                    }}
                    onKeyDown={(e) => {
                      if (matchedId && (e.key === 'Enter' || e.key === ' ')) {
                        e.preventDefault();
                        toggleSiteSelection(matchedId);
                      }
                    }}
                    onMouseEnter={() => {
                      if (matchedId) setHoveredSiteId(matchedId);
                    }}
                    onMouseLeave={() => {
                      if (matchedId) setHoveredSiteId(null);
                    }}
                  >
                    <span className="dist-city">{row.city}</span>
                    <span className="dist-bar" aria-hidden="true">
                      <i style={{ width: `${row.barPercent}%` }} />
                    </span>
                    <span className="dist-km">{row.distance}</span>
                    {isAdmin ? (
                      <div
                        className="route-row-actions"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          className="route-mini-btn"
                          onClick={() => onEditRoute(row)}
                          title={`Edit ${row.city}`}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="route-mini-btn danger"
                          onClick={() => onDeleteRoute(row.id)}
                          title={`Remove ${row.city}`}
                        >
                          ✕
                        </button>
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>

          <figure
            className="globe-figure"
            data-reveal="up"
            style={{ '--reveal-delay': '120ms' }}
          >
            <div className="nepal-map-stage">
              <canvas
                ref={canvasRef}
                className="globe-canvas"
                role="img"
                aria-label="Interactive 3D relief map of Nepal centered on LD Cloud Core in Bishalnagar, Kathmandu, showing exact city locations including Janakpur, Biratnagar, Birgunj, Butwal, Chitwan, Pokhara, and Nepalgunj with live fiber route animations"
              />
            </div>
            <figcaption className="asia-map-caption">
              <span>
                <i className="k-lime" />
                LD Cloud Core · Bishalnagar, Kathmandu
              </span>
              <span>
                <i className="k-ice" />
                Exact Nepal POPs &amp; domestic fiber arcs (12–18ms)
              </span>
              <span className="hint">Drag to tilt · Hover pins</span>
            </figcaption>
          </figure>
        </div>
      </div>
    </section>
  );
}
