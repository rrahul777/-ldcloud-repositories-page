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

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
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
const LABEL_FONT_SIZE = 12;
const LABEL_LETTER_SPACING = 0.2;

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

function findRouteForSite(siteId, siteName, routes, sites) {
  const nonUpstream = routes.filter((r) => !r.upstream);
  const exact = nonUpstream.find((r) => matchSiteForRoute(r, sites) === siteId);
  if (exact) return exact;
  if (siteName) {
    const lower = siteName.toLowerCase();
    const byName = nonUpstream.find((r) =>
      String(r.city || '').toLowerCase().includes(lower)
    );
    if (byName) return byName;
  }
  return null;
}

function resolveCanvasManropeFamily(canvasEl) {
  if (typeof window === 'undefined') return 'sans-serif';
  const rootVar = getComputedStyle(document.documentElement)
    .getPropertyValue('--font-manrope')
    .trim();
  const computed =
    getComputedStyle(canvasEl).fontFamily ||
    getComputedStyle(document.body).fontFamily;
  if (rootVar) {
    return `${rootVar}, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
  }
  return computed || 'sans-serif';
}

function measureSpacedTextWidth(ctx, text, spacingPx = LABEL_LETTER_SPACING) {
  if ('letterSpacing' in ctx) {
    ctx.letterSpacing = `${spacingPx}px`;
    return ctx.measureText(text).width;
  }
  const base = ctx.measureText(text).width;
  return base + Math.max(0, text.length - 1) * spacingPx;
}

function renderSpacedText(ctx, text, x, y, method, spacingPx = LABEL_LETTER_SPACING) {
  if ('letterSpacing' in ctx) {
    ctx.letterSpacing = `${spacingPx}px`;
    ctx[method](text, x, y);
    return;
  }
  const totalW = measureSpacedTextWidth(ctx, text, spacingPx);
  let cursorX =
    ctx.textAlign === 'center'
      ? x - totalW * 0.5
      : ctx.textAlign === 'end' || ctx.textAlign === 'right'
        ? x - totalW
        : x;
  const prevAlign = ctx.textAlign;
  ctx.textAlign = 'left';
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    ctx[method](ch, cursorX, y);
    cursorX += ctx.measureText(ch).width + spacingPx;
  }
  ctx.textAlign = prevAlign;
}

function drawRoundedPill(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function segsIntersect(ax, ay, bx, by, cx, cy, dx, dy) {
  const ccw = (p1x, p1y, p2x, p2y, p3x, p3y) =>
    (p3y - p1y) * (p2x - p1x) > (p2y - p1y) * (p3x - p1x);
  return (
    ccw(ax, ay, cx, cy, dx, dy) !== ccw(bx, by, cx, cy, dx, dy) &&
    ccw(ax, ay, bx, by, cx, cy) !== ccw(ax, ay, bx, by, dx, dy)
  );
}

function buildPolylineEntry(pts) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < pts.length; i++) {
    const px = pts[i][0];
    const py = pts[i][1];
    if (px < minX) minX = px;
    if (py < minY) minY = py;
    if (px > maxX) maxX = px;
    if (py > maxY) maxY = py;
  }
  return { pts, minX, minY, maxX, maxY };
}

function rectClearsObstacles(rx, ry, rw, rh, obstacles, pad) {
  const x1 = rx - pad;
  const y1 = ry - pad;
  const x2 = rx + rw + pad;
  const y2 = ry + rh + pad;
  const corners = [
    [x1, y1],
    [x2, y1],
    [x2, y2],
    [x1, y2],
  ];
  for (let o = 0; o < obstacles.length; o++) {
    const ob = obstacles[o];
    if (ob.maxX < x1 || ob.minX > x2 || ob.maxY < y1 || ob.minY > y2) {
      continue;
    }
    const poly = ob.pts;
    for (let i = 0; i < poly.length - 1; i++) {
      const ax = poly[i][0];
      const ay = poly[i][1];
      const bx = poly[i + 1][0];
      const by = poly[i + 1][1];
      if (
        (ax >= x1 && ax <= x2 && ay >= y1 && ay <= y2) ||
        (bx >= x1 && bx <= x2 && by >= y1 && by <= y2)
      ) {
        return false;
      }
      for (let c = 0; c < 4; c++) {
        const [cx, cy] = corners[c];
        const [dx, dy] = corners[(c + 1) % 4];
        if (segsIntersect(ax, ay, bx, by, cx, cy, dx, dy)) {
          return false;
        }
      }
    }
  }
  return true;
}

function segClearsRect(ax, ay, bx, by, rect, pad = 2) {
  const x1 = rect[0] - pad;
  const y1 = rect[1] - pad;
  const x2 = rect[0] + rect[2] + pad;
  const y2 = rect[1] + rect[3] + pad;
  if (
    (ax >= x1 && ax <= x2 && ay >= y1 && ay <= y2) ||
    (bx >= x1 && bx <= x2 && by >= y1 && by <= y2)
  ) {
    return false;
  }
  const corners = [
    [x1, y1],
    [x2, y1],
    [x2, y2],
    [x1, y2],
  ];
  for (let c = 0; c < 4; c++) {
    const [cx, cy] = corners[c];
    const [dx, dy] = corners[(c + 1) % 4];
    if (segsIntersect(ax, ay, bx, by, cx, cy, dx, dy)) return false;
  }
  return true;
}

function rectsOverlap(a, b, pad = 4) {
  return (
    a[0] - pad < b[0] + b[2] &&
    a[0] + a[2] + pad > b[0] &&
    a[1] - pad < b[1] + b[3] &&
    a[1] + a[3] + pad > b[1]
  );
}

function buildLabelCandidates(site, isCompact) {
  const primaryDx = isCompact && site.mobileDx !== undefined ? site.mobileDx : site.dx ?? 8;
  const primaryDy = isCompact && site.mobileDy !== undefined ? site.mobileDy : site.dy ?? -10;
  const primaryAlign =
    isCompact && site.mobileAlign !== undefined
      ? site.mobileAlign
      : site.align || 'start';

  const list = [[primaryDx, primaryDy, primaryAlign]];
  const distances = [12, 16, 22, 30, 42];
  for (const d of distances) {
    list.push(
      [-d * 0.45, d, 'end'],
      [0, d, 'center'],
      [d * 0.45, d, 'start'],
      [-d, 0, 'end'],
      [d, 0, 'start'],
      [-d * 0.45, -d, 'end'],
      [0, -d, 'center'],
      [d * 0.45, -d, 'start']
    );
  }
  return list;
}

function resolveCandidateRect(topX, topY, dx, dy, align, boxW, boxH) {
  const tx = topX + dx;
  const ty = topY + dy;
  const lx =
    align === 'end' ? tx - boxW : align === 'center' ? tx - boxW * 0.5 : tx;
  const ry = ty - boxH * 0.5;
  return { tx, ty, lx, ry, rect: [lx, ry, boxW, boxH] };
}

function findLabelPlacement({
  topX,
  topY,
  boxW,
  boxH,
  candidates,
  W,
  H,
  dotBoxes,
  placedBoxes,
  placedLeaders,
  strictObstacles,
  borderOnlyObstacles,
}) {
  const evaluate = (checkObstacles, checkLeaders, padObs, padBox) => {
    for (const [dx, dy, align] of candidates) {
      const resolved = resolveCandidateRect(topX, topY, dx, dy, align, boxW, boxH);
      const { lx, ry, rect } = resolved;
      if (lx < 4 || lx + boxW > W - 4 || ry < 4 || ry + boxH > H - 4) continue;
      if (dotBoxes.some((db) => rectsOverlap(rect, db, 4))) continue;
      if (placedBoxes.some((pb) => rectsOverlap(rect, pb, padBox))) continue;
      if (checkObstacles && !rectClearsObstacles(lx, ry, boxW, boxH, checkObstacles, padObs)) {
        continue;
      }
      const anchorX = Math.max(lx, Math.min(lx + boxW, topX));
      const anchorY = Math.max(ry, Math.min(ry + boxH, topY));
      if (checkLeaders) {
        const leaderCrosses =
          placedBoxes.some((pb) => !segClearsRect(topX, topY, anchorX, anchorY, pb, 2)) ||
          placedLeaders.some((pl) =>
            segsIntersect(topX, topY, anchorX, anchorY, pl[0], pl[1], pl[2], pl[3])
          );
        if (leaderCrosses) continue;
      }
      return { ...resolved, align, anchorX, anchorY };
    }
    return null;
  };

  return (
    evaluate(strictObstacles, true, 1.5, 3) ||
    evaluate(strictObstacles, false, 1.2, 2.5) ||
    evaluate(borderOnlyObstacles, false, 1, 2) ||
    evaluate(null, false, 0, 1) ||
    (() => {
      const [dx, dy, align] = candidates[0];
      const resolved = resolveCandidateRect(topX, topY, dx, dy, align, boxW, boxH);
      const lx = Math.max(4, Math.min(W - boxW - 4, resolved.lx));
      const ry = Math.max(4, Math.min(H - boxH - 4, resolved.ry));
      const tx = align === 'end' ? lx + boxW : align === 'center' ? lx + boxW * 0.5 : lx;
      const ty = ry + boxH * 0.5;
      const anchorX = Math.max(lx, Math.min(lx + boxW, topX));
      const anchorY = Math.max(ry, Math.min(ry + boxH, topY));
      return { tx, ty, lx, ry, rect: [lx, ry, boxW, boxH], align, anchorX, anchorY };
    })()
  );
}

export default function NepalAsiaMapSection({
  motionPaused = false,
  suspended = false,
  isAdmin = false,
  routes = [],
  facts = LDCLOUD_FACILITY_FACTS,
  hasRoutesChanges = false,
  hasFactsChanges = false,
  onAddRoute,
  onEditRoute,
  onDeleteRoute,
  onResetRoutes,
  onAddFact,
  onEditFact,
  onDeleteFact,
  onResetFacts,
}) {
  const stageRef = useRef(null);
  const canvasRef = useRef(null);
  const tooltipRef = useRef(null);
  const motionPausedRef = useRef(motionPaused || suspended);
  const suspendedRef = useRef(suspended);
  const activeSiteRef = useRef(null);
  const syncTooltipRef = useRef(null);
  const redrawStaticRef = useRef(null);

  const [hoveredSiteId, setHoveredSiteId] = useState(null);
  const [selectedSiteId, setSelectedSiteId] = useState(null);

  const activeFocusId = hoveredSiteId || selectedSiteId;

  // Combine core Nepal POPs + any extra recognized Nepal cities added in custom routes
  const activeSites = useMemo(() => {
    const base = NEPAL_MAP_SITES.map((site) => {
      const matched = findRouteForSite(site.id, site.name, routes, NEPAL_MAP_SITES);
      return matched?.distance ? { ...site, latency: matched.distance } : { ...site };
    });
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
            latency: row.distance || '6–10 ms',
            upstream: Boolean(row.upstream),
          });
        }
      }
    }
    return base.map((s, idx) => buildSiteWithArc(s, idx));
  }, [routes]);

  const tooltipDataMap = useMemo(() => {
    const map = new Map();
    const homeRoute = findRouteForSite(MAP_HOME.id, 'kathmandu', routes, activeSites);
    map.set(MAP_HOME.id, {
      id: MAP_HOME.id,
      city: 'Kathmandu',
      province: MAP_HOME.province,
      latency: homeRoute?.distance || MAP_HOME.latency,
      isHome: true,
    });
    for (const site of activeSites) {
      map.set(site.id, {
        id: site.id,
        city: site.name,
        province: site.province,
        latency: site.latency,
        isHome: false,
      });
    }
    return map;
  }, [activeSites, routes]);

  const activeTooltip = activeFocusId ? tooltipDataMap.get(activeFocusId) || null : null;

  const activeSitesRef = useRef(activeSites);
  useEffect(() => {
    activeSitesRef.current = activeSites;
  }, [activeSites]);

  useLayoutEffect(() => {
    motionPausedRef.current = motionPaused || suspended;
    suspendedRef.current = suspended;
    activeSiteRef.current = activeFocusId;
    if (activeFocusId) {
      syncTooltipRef.current?.(activeFocusId);
    }
    if (motionPausedRef.current && !suspendedRef.current) {
      redrawStaticRef.current?.();
    }
  }, [activeFocusId, activeSites, motionPaused, suspended]);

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
    let lastHitBoxes = [];
    let lastAnimT = 0;
    let disposed = false;
    let manropeFamily = resolveCanvasManropeFamily(cv);

    const still =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    function syncTooltipPosition(explicitFocusId) {
      const tipEl = tooltipRef.current;
      const stageEl = stageRef.current;
      const focusId = explicitFocusId || activeSiteRef.current;
      if (!tipEl || !stageEl || !focusId) return;
      const pin = lastPinScreenCoords.find((p) => p.id === focusId);
      if (!pin) return;

      const stageW = stageEl.clientWidth;
      const stageH = stageEl.clientHeight;
      const tipW = tipEl.offsetWidth || 164;
      const tipH = tipEl.offsetHeight || 52;
      const pinX = cv.offsetLeft + pin.x;
      const pinY = cv.offsetTop + pin.y;

      const pad = 8;
      const left = Math.max(
        pad,
        Math.min(stageW - tipW - pad, pinX - tipW * 0.5)
      );
      const preferBelow = focusId === MAP_HOME.id || pinY - tipH - 14 < pad;
      let top = preferBelow ? pinY + 16 : pinY - tipH - 14;
      if (preferBelow && top + tipH > stageH - pad) {
        top = pinY - tipH - 14;
      }
      top = Math.max(pad, Math.min(stageH - tipH - pad, top));

      tipEl.style.left = `${left.toFixed(1)}px`;
      tipEl.style.top = `${top.toFixed(1)}px`;
      tipEl.style.opacity = '1';
    }

    syncTooltipRef.current = syncTooltipPosition;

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

    const resizeObs = new ResizeObserver(() => {
      size();
      if (still || motionPausedRef.current) {
        drawFrame(lastAnimT);
      }
    });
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
      lastAnimT = animT;
      const sites = activeSitesRef.current;
      const highlightedId = activeSiteRef.current;
      const project = createProjector(yaw, pitch);
      const isCompact = W < 450;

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

      // 6. Crisp glowing outer Nepal border rim (lime) & obstacle projection cache
      const outerTopPts = NEPAL_3D_GEO.outerXY.map((pt) =>
        project(pt[0], pt[1], SLAB_TOP)
      );
      ctx.beginPath();
      for (let i = 0; i < outerTopPts.length; i++) {
        if (i === 0) ctx.moveTo(outerTopPts[i][0], outerTopPts[i][1]);
        else ctx.lineTo(outerTopPts[i][0], outerTopPts[i][1]);
      }
      ctx.closePath();
      ctx.lineWidth = 2.0;
      ctx.strokeStyle = 'rgba(219, 255, 128, 0.85)';
      ctx.stroke();

      const outerTopClosed = [...outerTopPts, outerTopPts[0]];
      const arcObstacleEntries = [];

      // 7. 3D Elevated Teal Fiber Arcs & Comet-Tail Pulses strictly inside Nepal
      for (const site of sites) {
        const isHighlighted = highlightedId === site.id;
        const dimOthers = Boolean(
          highlightedId && highlightedId !== MAP_HOME.id && !isHighlighted
        );
        const pp = site.arcPts.map((pt) => project(pt[0], pt[1], pt[2]));
        arcObstacleEntries.push(buildPolylineEntry(pp));

        // Main 3D elevated curved teal arc (no duplicating flat grey ground line)
        ctx.beginPath();
        for (let i = 0; i < pp.length; i++) {
          if (i === 0) ctx.moveTo(pp[i][0], pp[i][1]);
          else ctx.lineTo(pp[i][0], pp[i][1]);
        }
        ctx.lineWidth = isHighlighted ? 2.4 : 1.45;
        ctx.strokeStyle = isHighlighted
          ? 'rgba(104, 227, 224, 0.98)'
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
          ctx.fillStyle = '#68e3e0';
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
          isHighlighted ? 'rgba(104, 227, 224, 1)' : 'rgba(104, 227, 224, 0.88)'
        );
        gg.addColorStop(1, 'rgba(104, 227, 224, 0)');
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
            ? `rgba(104, 227, 224, ${(1 - arrivalPhase) * 0.95})`
            : `rgba(104, 227, 224, ${(1 - arrivalPhase) * (dimOthers ? 0.25 : 0.65)})`;
          ctx.lineWidth = isHighlighted ? 1.7 : 1.15;
          ctx.stroke();
        }
      }

      // 8. Kathmandu Pulse Rings & Crimson Glow (under pins & labels)
      const homeBase = project(HOME_XY[0], HOME_XY[1], SLAB_TOP + 0.01);
      const homeTop = project(HOME_XY[0], HOME_XY[1], SLAB_TOP + 0.095);
      const isHomeHighlighted = highlightedId === MAP_HOME.id;

      drawTiltedRing(HOME_XY[0], HOME_XY[1], SLAB_TOP + 0.008, 0.24, project);
      ctx.fillStyle = 'rgba(220, 20, 60, 0.35)';
      ctx.fill();

      const pu = (animT % 2200) / 2200;
      for (const off of [0, 0.5]) {
        const q = (pu + off) % 1;
        drawTiltedRing(
          HOME_XY[0],
          HOME_XY[1],
          SLAB_TOP + 0.012,
          0.06 + q * 0.38,
          project
        );
        ctx.strokeStyle = `rgba(220, 20, 60, ${(1 - q) * 0.88})`;
        ctx.lineWidth = 1.9;
        ctx.stroke();
      }

      // 9. Exact Site Pins + Collision-Free Manrope Labels & Kathmandu Pill
      const sortedSites = sites
        .map((site) => {
          const base = project(site.mx, site.my, SLAB_TOP + 0.01);
          const top = project(site.mx, site.my, SLAB_TOP + 0.055);
          return { site, base, top, depth: base[2] };
        })
        .sort((u, v) => u.depth - v.depth);

      const borderOnlyObstacles = [buildPolylineEntry(outerTopClosed)];
      const strictObstacles = [
        ...borderOnlyObstacles,
        ...arcObstacleEntries,
      ];

      const dotBoxes = [
        [homeTop[0] - 5, homeTop[1] - 5, 10, Math.max(10, homeBase[1] - homeTop[1] + 6)],
        ...sortedSites.map(({ top }) => [top[0] - 4, top[1] - 4, 8, 8]),
      ];

      const hitPins = [
        { id: MAP_HOME.id, x: homeTop[0], y: homeTop[1], baseX: homeBase[0], baseY: homeBase[1] },
      ];
      const hitBoxes = [];
      const placedBoxes = [];
      const placedLeaders = [];

      // Draw all non-Kathmandu white dots & stems first
      for (const { site, base, top } of sortedSites) {
        const isHighlighted = highlightedId === site.id;
        hitPins.push({
          id: site.id,
          x: top[0],
          y: top[1],
          baseX: base[0],
          baseY: base[1],
        });

        // 3D pin stem
        ctx.beginPath();
        ctx.moveTo(base[0], base[1]);
        ctx.lineTo(top[0], top[1]);
        ctx.lineWidth = isHighlighted ? 2.2 : 1.5;
        ctx.strokeStyle = '#68e3e0';
        ctx.stroke();

        // Ground shadow ring at exact coordinate
        drawTiltedRing(site.mx, site.my, SLAB_TOP + 0.005, 0.06, project);
        ctx.fillStyle = isHighlighted
          ? 'rgba(104, 227, 224, 0.42)'
          : 'rgba(104, 227, 224, 0.25)';
        ctx.fill();

        // Pin head: white dot (with subtle teal focus ring when highlighted)
        const pinR = (isHighlighted ? 4.6 : 3.5) * top[3];
        if (isHighlighted) {
          ctx.beginPath();
          ctx.arc(top[0], top[1], pinR + 3, 0, Math.PI * 2);
          ctx.strokeStyle = 'rgba(104, 227, 224, 0.85)';
          ctx.lineWidth = 1.6;
          ctx.stroke();
        }
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(top[0], top[1], pinR, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = '#07111e';
        ctx.stroke();
      }

      // Draw Kathmandu core pillar, crimson glow & crimson dot with white 2px ring
      ctx.beginPath();
      ctx.moveTo(homeBase[0], homeBase[1]);
      ctx.lineTo(homeTop[0], homeTop[1]);
      ctx.lineWidth = 2.4;
      ctx.strokeStyle = '#DC143C';
      ctx.stroke();

      const homeGlowR = (isHomeHighlighted ? 20 : 16) * homeTop[3];
      const homeGlow = ctx.createRadialGradient(
        homeTop[0],
        homeTop[1],
        0,
        homeTop[0],
        homeTop[1],
        homeGlowR
      );
      homeGlow.addColorStop(0, 'rgba(220, 20, 60, 0.35)');
      homeGlow.addColorStop(1, 'rgba(220, 20, 60, 0)');
      ctx.fillStyle = homeGlow;
      ctx.beginPath();
      ctx.arc(homeTop[0], homeTop[1], homeGlowR, 0, Math.PI * 2);
      ctx.fill();

      const homeDotR = (isHomeHighlighted ? 6.0 : 5.2) * homeTop[3];
      ctx.fillStyle = '#DC143C';
      ctx.beginPath();
      ctx.arc(homeTop[0], homeTop[1], homeDotR, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();

      // Reserve & draw Kathmandu pill label FIRST so no city label overlaps it
      ctx.font = `700 ${LABEL_FONT_SIZE}px ${manropeFamily}`;
      ctx.textBaseline = 'middle';
      const ktmText = MAP_HOME.shortName;
      const ktmTextW = measureSpacedTextWidth(ctx, ktmText, LABEL_LETTER_SPACING);
      const pillPadX = 8;
      const pillW = ktmTextW + pillPadX * 2;
      const pillH = 20;
      const ktmPlace = findLabelPlacement({
        topX: homeTop[0],
        topY: homeTop[1],
        boxW: pillW,
        boxH: pillH,
        candidates: buildLabelCandidates(MAP_HOME, isCompact),
        W,
        H,
        dotBoxes,
        placedBoxes,
        placedLeaders,
        strictObstacles,
        borderOnlyObstacles,
      });

      placedBoxes.push(ktmPlace.rect);
      placedLeaders.push([homeTop[0], homeTop[1], ktmPlace.anchorX, ktmPlace.anchorY]);
      hitBoxes.push({ id: MAP_HOME.id, rect: ktmPlace.rect });

      // Thin subtle connector from Kathmandu dot to pill edge
      const ktmDist = Math.hypot(
        ktmPlace.anchorX - homeTop[0],
        ktmPlace.anchorY - homeTop[1]
      );
      if (ktmDist > 4) {
        ctx.beginPath();
        ctx.moveTo(homeTop[0], homeTop[1]);
        ctx.lineTo(ktmPlace.anchorX, ktmPlace.anchorY);
        ctx.lineWidth = isHomeHighlighted ? 1.2 : 0.9;
        ctx.strokeStyle = 'rgba(220, 20, 60, 0.72)';
        ctx.stroke();
      }

      // Draw Kathmandu #DC143C rounded pill + white 700 text
      ctx.save();
      ctx.shadowColor = 'rgba(4, 10, 20, 0.55)';
      ctx.shadowBlur = 8;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 2;
      drawRoundedPill(ctx, ktmPlace.lx, ktmPlace.ry, pillW, pillH, pillH * 0.5);
      ctx.fillStyle = '#DC143C';
      ctx.fill();
      ctx.restore();

      ctx.lineWidth = isHomeHighlighted ? 1.5 : 1;
      ctx.strokeStyle = isHomeHighlighted
        ? 'rgba(255, 255, 255, 0.92)'
        : 'rgba(255, 255, 255, 0.25)';
      drawRoundedPill(ctx, ktmPlace.lx, ktmPlace.ry, pillW, pillH, pillH * 0.5);
      ctx.stroke();

      ctx.font = `700 ${LABEL_FONT_SIZE}px ${manropeFamily}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#FFFFFF';
      renderSpacedText(
        ctx,
        ktmText,
        ktmPlace.lx + pillW * 0.5,
        ktmPlace.ry + pillH * 0.5 + 0.5,
        'fillText',
        LABEL_LETTER_SPACING
      );

      // Draw all other city labels in Manrope 600, 12px, 0.2px tracking, #F1F5F9 + soft dark halo
      ctx.font = `600 ${LABEL_FONT_SIZE}px ${manropeFamily}`;
      ctx.textBaseline = 'middle';
      const labelH = 14;

      for (const { site, top } of sortedSites) {
        const isHighlighted = highlightedId === site.id;
        const tw = measureSpacedTextWidth(ctx, site.name, LABEL_LETTER_SPACING);
        const place = findLabelPlacement({
          topX: top[0],
          topY: top[1],
          boxW: tw,
          boxH: labelH,
          candidates: buildLabelCandidates(site, isCompact),
          W,
          H,
          dotBoxes,
          placedBoxes,
          placedLeaders,
          strictObstacles,
          borderOnlyObstacles,
        });

        placedBoxes.push(place.rect);
        placedLeaders.push([top[0], top[1], place.anchorX, place.anchorY]);
        hitBoxes.push({
          id: site.id,
          rect: [place.lx - 3, place.ry - 3, tw + 6, labelH + 6],
        });

        // Subtle leader line stopping cleanly before the label box
        const ldx = place.anchorX - top[0];
        const ldy = place.anchorY - top[1];
        const lDist = Math.hypot(ldx, ldy);
        if (lDist > 5) {
          const stopScale = (lDist - 3) / lDist;
          ctx.beginPath();
          ctx.moveTo(top[0], top[1]);
          ctx.lineTo(top[0] + ldx * stopScale, top[1] + ldy * stopScale);
          ctx.lineWidth = isHighlighted ? 1.15 : 0.85;
          ctx.strokeStyle = isHighlighted
            ? 'rgba(104, 227, 224, 0.92)'
            : 'rgba(104, 227, 224, 0.48)';
          ctx.stroke();
        }

        ctx.textAlign = place.align;
        ctx.save();
        ctx.lineJoin = 'round';
        ctx.miterLimit = 2;
        ctx.shadowColor = 'rgba(4, 10, 20, 0.9)';
        ctx.shadowBlur = 4;
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = 1;
        ctx.lineWidth = 3.2;
        ctx.strokeStyle = 'rgba(7, 17, 30, 0.88)';
        renderSpacedText(ctx, site.name, place.tx, place.ty, 'strokeText', LABEL_LETTER_SPACING);
        ctx.restore();

        ctx.fillStyle = isHighlighted ? '#FFFFFF' : '#F1F5F9';
        renderSpacedText(ctx, site.name, place.tx, place.ty, 'fillText', LABEL_LETTER_SPACING);
      }

      if ('letterSpacing' in ctx) {
        ctx.letterSpacing = '0px';
      }

      lastPinScreenCoords = hitPins;
      lastHitBoxes = hitBoxes;
      syncTooltipPosition();
    }

    redrawStaticRef.current = () => drawFrame(lastAnimT);

    if (typeof document !== 'undefined' && document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        if (disposed) return;
        manropeFamily = resolveCanvasManropeFamily(cv);
        drawFrame(lastAnimT);
      });
    }

    function hitTestPin(clientX, clientY, maxRadius = 22) {
      const rect = cv.getBoundingClientRect();
      const x = clientX - rect.left;
      const y = clientY - rect.top;
      let bestId = null;
      let bestDist = maxRadius;
      for (const pin of lastPinScreenCoords) {
        const dTop = Math.hypot(pin.x - x, pin.y - y);
        const dBase = Math.hypot(pin.baseX - x, pin.baseY - y);
        const d = Math.min(dTop, dBase);
        if (d < bestDist) {
          bestDist = d;
          bestId = pin.id;
        }
      }
      if (bestId) return bestId;
      for (let i = lastHitBoxes.length - 1; i >= 0; i--) {
        const box = lastHitBoxes[i];
        const [bx, by, bw, bh] = box.rect;
        if (x >= bx && x <= bx + bw && y >= by && y <= by + bh) {
          return box.id;
        }
      }
      return null;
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
        } else {
          setSelectedSiteId(null);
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
      disposed = true;
      cancelAnimationFrame(rafId);
      resizeObs.disconnect();
      visObs.disconnect();
      cv.removeEventListener('pointerdown', onPointerDown);
      cv.removeEventListener('pointermove', onPointerMove);
      cv.removeEventListener('pointerup', onPointerUp);
      cv.removeEventListener('pointercancel', onPointerUp);
      cv.removeEventListener('pointerleave', onPointerLeave);
      syncTooltipRef.current = null;
      redrawStaticRef.current = null;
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
              Packages arrive in 6–10ms average domestic latency without crossing
              overseas hops.
            </p>

            {/* Authentic Infrastructure Facts from https://ldcloudnp.com/ */}
            {isAdmin ? (
              <div className="admin-routes-bar admin-facts-bar">
                <span className="admin-sub-label">ADMIN · FACILITY SPECS</span>
                <div className="admin-routes-btns">
                  {hasFactsChanges ? (
                    <button
                      type="button"
                      className="table-action-btn"
                      onClick={onResetFacts}
                    >
                      Reset specs
                    </button>
                  ) : null}
                  <button
                    type="button"
                    id="add-fact-btn"
                    className="table-action-btn edit"
                    onClick={onAddFact}
                  >
                    + Add Spec
                  </button>
                </div>
              </div>
            ) : null}

            <div
              className="ldcloud-facts-grid"
              data-reveal="up"
              style={{ '--reveal-delay': '60ms' }}
            >
              {(facts && facts.length > 0 ? facts : LDCLOUD_FACILITY_FACTS).map((fact, idx) => (
                <div
                  key={fact.id || fact.label}
                  data-fact-id={fact.id}
                  className="ldcloud-fact-chip"
                  style={{ '--fact-idx': idx }}
                >
                  <div className="ldcloud-fact-top">
                    <span className="ldcloud-fact-label">{fact.label}</span>
                    {isAdmin ? (
                      <div className="ldcloud-fact-actions">
                        <button
                          type="button"
                          className="route-mini-btn"
                          onClick={() => onEditFact(fact)}
                          title={`Edit ${fact.label}`}
                        >
                          Edit
                        </button>
                        {facts.length > 1 ? (
                          <button
                            type="button"
                            className="route-mini-btn danger"
                            onClick={() => onDeleteFact(fact.id)}
                            title={`Remove ${fact.label}`}
                          >
                            ✕
                          </button>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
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
            <div ref={stageRef} className="nepal-map-stage">
              <canvas
                ref={canvasRef}
                className="globe-canvas"
                role="img"
                aria-label="Interactive 3D relief map of Nepal centered on LD Cloud Core in Bishalnagar, Kathmandu, showing exact city locations including Janakpur, Biratnagar, Birgunj, Butwal, Chitwan, Pokhara, and Nepalgunj with live fiber route animations"
              />
              {activeTooltip ? (
                <div
                  ref={tooltipRef}
                  className={`nepal-map-tooltip${activeTooltip.isHome ? ' is-home' : ''}`}
                  role="status"
                  aria-live="polite"
                >
                  <div className="nepal-map-tooltip-head">
                    <span className="nepal-map-tooltip-city">{activeTooltip.city}</span>
                    <span className="nepal-map-tooltip-latency">{activeTooltip.latency}</span>
                  </div>
                  <div className="nepal-map-tooltip-province">{activeTooltip.province}</div>
                </div>
              ) : null}
            </div>
            <figcaption className="asia-map-caption">
              <span>
                <i className="k-crimson" />
                LD Cloud Core · Bishalnagar, Kathmandu
              </span>
              <span>
                <i className="k-ice" />
                Exact Nepal POPs &amp; domestic fiber arcs (6–10ms)
              </span>
              <span className="hint">Drag to tilt · Hover or tap pins</span>
            </figcaption>
          </figure>
        </div>
      </div>
    </section>
  );
}
