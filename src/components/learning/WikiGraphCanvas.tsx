import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Compass,
  Maximize2,
  Orbit,
  PenLine,
  Search,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  LearningArticle,
  LearningDiscipline,
  LearningDisciplineId,
} from '../../types/social';
import {
  WikiGraphNode3D,
  buildWikiGraph3D,
  computeFocusAnglesFor3DNode,
  doesArticleMatchSubjects,
  project3DPoint,
  resolveMatchingDisciplinesForSubjects,
  rotate3DPoint,
} from '../../engine/learning';
import { FluentEmoji } from '../FluentEmoji';

interface WikiGraphCanvasProps {
  disciplines: LearningDiscipline[];
  items: LearningArticle[];
  completedLessonIds: string[];
  selectedSubjects?: string[];
  onOpenArticle: (itemId: string) => void;
  onProposeForArticle: (item: LearningArticle) => void;
}

interface Star3D {
  x: number;
  y: number;
  z: number;
  r: number;
  alpha: number;
  tint: string;
}

interface ProjectedHit {
  node: WikiGraphNode3D;
  screenX: number;
  screenY: number;
  radiusPx: number;
  depth: number;
  scale: number;
  opacity: number;
}

function generate3DStarfield(count: number = 220, seed: number = 73): Star3D[] {
  let s = seed % 2147483647;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  const tints = ['#ffffff', '#dbeafe', '#e9d5ff', '#ccfbf1', '#fef3c7'];
  const stars: Star3D[] = [];
  for (let i = 0; i < count; i++) {
    const theta = rand() * Math.PI * 2;
    const phi = Math.acos(2 * rand() - 1);
    const dist = 540 + rand() * 440;
    stars.push({
      x: Math.sin(phi) * Math.cos(theta) * dist,
      y: Math.cos(phi) * dist,
      z: Math.sin(phi) * Math.sin(theta) * dist,
      r: 0.65 + rand() * 1.45,
      alpha: 0.22 + rand() * 0.6,
      tint: tints[Math.floor(rand() * tints.length)],
    });
  }
  return stars;
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return `rgba(99, 102, 241, ${alpha})`;
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function normalizeAngleDelta(from: number, to: number): number {
  let diff = (to - from) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

export const WikiGraphCanvas: React.FC<WikiGraphCanvasProps> = ({
  disciplines,
  items,
  completedLessonIds,
  selectedSubjects = [],
  onOpenArticle,
  onProposeForArticle,
}) => {
  const graph = useMemo(() => buildWikiGraph3D(disciplines, items), [disciplines, items]);
  const stars = useMemo(() => generate3DStarfield(230, 73), []);
  const completedSet = useMemo(() => new Set(completedLessonIds), [completedLessonIds]);

  const [yaw, setYaw] = useState(0.42);
  const [pitch, setPitch] = useState(0.22);
  const [zoom, setZoom] = useState(1.0);
  const [autoOrbit, setAutoOrbit] = useState(false);

  const [search, setSearch] = useState('');
  const [focusedDisc, setFocusedDisc] = useState<LearningDisciplineId | 'all' | 'interests'>('all');
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);

  const interestNodeIds = useMemo(() => {
    if (!selectedSubjects || selectedSubjects.length === 0) return new Set<string>();
    const matchedDiscs = resolveMatchingDisciplinesForSubjects(selectedSubjects);
    const set = new Set<string>();
    for (const dId of matchedDiscs) {
      set.add(`hub_${dId}`);
    }
    for (const item of items) {
      if (doesArticleMatchSubjects(item, selectedSubjects)) {
        set.add(item.id);
        set.add(`hub_${item.disciplineId}`);
      }
    }
    return set;
  }, [items, selectedSubjects]);

  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const projectedHitsRef = useRef<ProjectedHit[]>([]);

  const cameraRef = useRef({ yaw, pitch, zoom });
  cameraRef.current = { yaw, pitch, zoom };

  const animRef = useRef<number | null>(null);
  const dragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    startYaw: number;
    startPitch: number;
    moved: boolean;
  }>({ active: false, startX: 0, startY: 0, startYaw: 0, startPitch: 0, moved: false });

  const matchingIds = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q && focusedDisc === 'all') return null;
    const set = new Set<string>();
    for (const node of graph.nodes) {
      const discOk =
        focusedDisc === 'all' ||
        (focusedDisc === 'interests' ? interestNodeIds.has(node.id) : node.disciplineId === focusedDisc);
      const qOk =
        !q ||
        node.label.toLowerCase().includes(q) ||
        node.subtitle.toLowerCase().includes(q) ||
        node.tags.some((t) => t.toLowerCase().includes(q));
      if (discOk && qOk) {
        set.add(node.id);
        if (node.kind !== 'hub') set.add(`hub_${node.disciplineId}`);
      }
    }
    return set;
  }, [graph.nodes, search, focusedDisc, interestNodeIds]);

  const selectedNode = useMemo(
    () => graph.nodes.find((n) => n.id === selectedNodeId) || null,
    [graph.nodes, selectedNodeId]
  );

  const selectedArticle = useMemo(() => {
    if (!selectedNode || selectedNode.kind === 'hub') return null;
    return items.find((i) => i.id === selectedNode.id) || null;
  }, [selectedNode, items]);

  const selectedDiscipline = useMemo(() => {
    if (!selectedNode) return null;
    return disciplines.find((d) => d.id === selectedNode.disciplineId) || null;
  }, [selectedNode, disciplines]);

  const cancelGlide = useCallback(() => {
    if (animRef.current !== null) {
      window.cancelAnimationFrame(animRef.current);
      animRef.current = null;
    }
  }, []);

  // Zero-bounce cubic-out 3D spherical glide to target (yaw, pitch, zoom)
  const glideTo = useCallback(
    (targetYaw: number, targetPitch: number, targetZoom: number, durationMs = 460) => {
      cancelGlide();
      const startYaw = cameraRef.current.yaw;
      const startPitch = cameraRef.current.pitch;
      const startZoom = cameraRef.current.zoom;
      const deltaYaw = normalizeAngleDelta(startYaw, targetYaw);
      const startTime = performance.now();

      const step = (now: number) => {
        const t = Math.min(1, (now - startTime) / durationMs);
        const ease = 1 - Math.pow(1 - t, 4);
        setYaw(startYaw + deltaYaw * ease);
        setPitch(startPitch + (targetPitch - startPitch) * ease);
        setZoom(startZoom + (targetZoom - startZoom) * ease);
        if (t < 1) {
          animRef.current = window.requestAnimationFrame(step);
        } else {
          animRef.current = null;
        }
      };
      animRef.current = window.requestAnimationFrame(step);
    },
    [cancelGlide]
  );

  useEffect(() => () => cancelGlide(), [cancelGlide]);

  const focusNode3D = useCallback(
    (node: WikiGraphNode3D) => {
      setSelectedNodeId(node.id);
      setAutoOrbit(false);
      const { yaw: ty, pitch: tp } = computeFocusAnglesFor3DNode(node.x, node.y, node.z);
      const targetZoom = node.kind === 'hub' ? 1.15 : 1.38;
      glideTo(ty, tp, targetZoom, 480);
    },
    [glideTo]
  );

  const handleDisciplinePill = (discId: LearningDisciplineId | 'all' | 'interests') => {
    setFocusedDisc(discId);
    if (discId === 'all') {
      setSelectedNodeId(null);
      glideTo(0.42, 0.22, 1.0, 440);
      return;
    }
    if (discId === 'interests') {
      const firstInterestHub = graph.nodes.find(
        (n) => n.kind === 'hub' && interestNodeIds.has(n.id)
      );
      if (firstInterestHub) focusNode3D(firstInterestHub);
      return;
    }
    const hub = graph.nodes.find((n) => n.id === `hub_${discId}`);
    if (hub) {
      focusNode3D(hub);
    }
  };

  const resetView = () => {
    setAutoOrbit(false);
    setFocusedDisc('all');
    setSearch('');
    setSelectedNodeId(null);
    glideTo(0.42, 0.22, 1.0, 460);
  };

  // Gentle 3D auto-orbit when toggled on
  useEffect(() => {
    if (!autoOrbit) return;
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(50, now - last);
      last = now;
      setYaw((y) => y + dt * 0.00032);
      raf = window.requestAnimationFrame(loop);
    };
    raf = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(raf);
  }, [autoOrbit]);

  // Smooth, non-passive scroll-wheel zoom (never triggers page scroll or sideways pan)
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      cancelGlide();
      const delta = -e.deltaY * 0.0014;
      setZoom((prev) => Number(Math.min(2.2, Math.max(0.5, prev * (1 + delta))).toFixed(3)));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [cancelGlide]);

  // Draw the True 3D Constellation on Canvas whenever camera/selection/resize updates
  const drawScene = useCallback(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const rect = container.getBoundingClientRect();
    const width = Math.max(300, Math.floor(rect.width));
    const height = Math.max(300, Math.floor(rect.height));
    const dpr = Math.min(2, window.devicePixelRatio || 1);

    if (canvas.width !== Math.floor(width * dpr) || canvas.height !== Math.floor(height * dpr)) {
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.scale(dpr, dpr);

    // 1. Deep Obsidian Cosmic Sky Gradient
    const bgGrad = ctx.createRadialGradient(
      width * 0.5,
      height * 0.44,
      20,
      width * 0.5,
      height * 0.48,
      Math.max(width, height) * 0.78
    );
    bgGrad.addColorStop(0, '#13172B');
    bgGrad.addColorStop(0.52, '#0A0C14');
    bgGrad.addColorStop(1, '#05060A');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    const cx = width * 0.5;
    const cy = height * 0.46; // Lift slightly above floating bottom control bar
    const fov = Math.min(width, height) * 1.05;

    // 2. 3D Parallax Starfield (rotates slowly at 35% camera speed for deep parallax)
    const starYaw = yaw * 0.35;
    const starPitch = pitch * 0.35;
    for (const s of stars) {
      const r = rotate3DPoint(s.x, s.y, s.z, starYaw, starPitch);
      if (r.z < -760) continue;
      const scale = fov / (960 - r.z);
      const sx = cx + r.x * scale;
      const sy = cy + r.y * scale;
      if (sx < -10 || sx > width + 10 || sy < -10 || sy > height + 10) continue;
      const rad = Math.max(0.45, s.r * scale * 0.95);
      ctx.globalAlpha = s.alpha * Math.min(1, Math.max(0.25, (r.z + 650) / 1100));
      ctx.fillStyle = s.tint;
      ctx.beginPath();
      ctx.arc(sx, sy, rad, 0, Math.PI * 2);
      ctx.fill();
      if (rad > 1.45) {
        ctx.strokeStyle = s.tint;
        ctx.lineWidth = 0.5;
        ctx.beginPath();
        ctx.moveTo(sx - rad * 2.4, sy);
        ctx.lineTo(sx + rad * 2.4, sy);
        ctx.moveTo(sx, sy - rad * 2.4);
        ctx.lineTo(sx, sy + rad * 2.4);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;

    // 3. Delicate 3D Celestial Sphere Guides (Equator + Tilted Meridian Rings)
    const draw3DRing = (radius: number, tiltX: number, tiltZ: number, alpha: number) => {
      ctx.save();
      ctx.strokeStyle = `rgba(255, 255, 255, ${alpha})`;
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 7]);
      ctx.beginPath();
      const segs = 72;
      for (let i = 0; i <= segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        const lx = Math.cos(a) * radius;
        const ly = 0;
        const lz = Math.sin(a) * radius;
        const y1 = ly * Math.cos(tiltX) - lz * Math.sin(tiltX);
        const z1 = ly * Math.sin(tiltX) + lz * Math.cos(tiltX);
        const x2 = lx * Math.cos(tiltZ) - y1 * Math.sin(tiltZ);
        const y2 = lx * Math.sin(tiltZ) + y1 * Math.cos(tiltZ);
        const p = project3DPoint(x2, y2, z1, yaw, pitch, zoom, cx, cy, fov);
        if (i === 0) ctx.moveTo(p.screenX, p.screenY);
        else ctx.lineTo(p.screenX, p.screenY);
      }
      ctx.stroke();
      ctx.restore();
    };
    draw3DRing(245, 0, 0, 0.06);
    draw3DRing(245, Math.PI / 2, 0.35, 0.045);
    draw3DRing(355, 0.25, -0.22, 0.035);

    // 4. Project all 3D nodes & build lookup map
    const projectedMap = new Map<string, ProjectedHit>();
    const hits: ProjectedHit[] = [];

    for (const node of graph.nodes) {
      const proj = project3DPoint(node.x, node.y, node.z, yaw, pitch, zoom, cx, cy, fov);
      const radiusPx = Math.max(7, node.radius * proj.scale);
      const hit: ProjectedHit = {
        node,
        screenX: proj.screenX,
        screenY: proj.screenY,
        radiusPx,
        depth: proj.depth,
        scale: proj.scale,
        opacity: proj.opacity,
      };
      projectedMap.set(node.id, hit);
      hits.push(hit);
    }

    // 5. Draw 3D Edges (cross-disciplinary first, then orbital spokes)
    for (const edge of graph.edges) {
      const from = projectedMap.get(edge.from);
      const to = projectedMap.get(edge.to);
      if (!from || !to) continue;

      const isDimmed = matchingIds && (!matchingIds.has(edge.from) || !matchingIds.has(edge.to));
      const isHighlighted =
        selectedNodeId === edge.from ||
        selectedNodeId === edge.to ||
        hoveredNodeId === edge.from ||
        hoveredNodeId === edge.to;

      const avgOpacity = (from.opacity + to.opacity) * 0.5;
      ctx.save();
      if (edge.kind === 'cross') {
        ctx.setLineDash([4, 5]);
        ctx.lineWidth = isHighlighted ? 1.8 : 0.9;
        ctx.strokeStyle = isHighlighted
          ? hexToRgba(edge.accentColor, 0.85)
          : `rgba(165, 180, 252, ${isDimmed ? 0.04 : 0.17 * avgOpacity})`;
      } else {
        ctx.lineWidth = isHighlighted ? 2.0 : 1.15;
        ctx.strokeStyle = hexToRgba(
          edge.accentColor,
          isDimmed ? 0.05 : isHighlighted ? 0.85 : 0.34 * avgOpacity
        );
      }

      ctx.beginPath();
      ctx.moveTo(from.screenX, from.screenY);
      ctx.lineTo(to.screenX, to.screenY);
      ctx.stroke();
      ctx.restore();
    }

    // 6. Painter's Algorithm: Sort back-to-front (lowest depth first)
    hits.sort((a, b) => a.depth - b.depth);
    projectedHitsRef.current = hits;

    // 7. Draw Frosted Glowing 3D Curved Pebbles with Depth Scale & Attenuation
    for (const hit of hits) {
      const { node, screenX, screenY, radiusPx, opacity } = hit;
      const isHub = node.kind === 'hub';
      const isSelected = selectedNodeId === node.id;
      const isHovered = hoveredNodeId === node.id;
      const isDimmed = Boolean(matchingIds && !matchingIds.has(node.id));
      const isInterestGlow = interestNodeIds.has(node.id);

      const article = !isHub ? items.find((i) => i.id === node.id) : null;
      const isCompleted =
        article &&
        (article.lessons && article.lessons.length > 0
          ? article.lessons.every((l) => completedSet.has(l.id))
          : completedSet.has(article.id));

      const effectiveAlpha = isDimmed ? 0.16 : isSelected || isHovered || isInterestGlow ? 1 : opacity;
      const rx = radiusPx * 1.12;
      const ry = radiusPx * 0.96;

      ctx.save();
      ctx.globalAlpha = effectiveAlpha;

      // Ambient radial aura for hubs, hovered, selected, or study-interest pebbles
      if (isHub || isSelected || isHovered || isInterestGlow) {
        const auraR = rx * (isSelected ? 2.2 : isInterestGlow ? 2.15 : isHub ? 1.9 : 1.75);
        const auraGrad = ctx.createRadialGradient(screenX, screenY, rx * 0.25, screenX, screenY, auraR);
        auraGrad.addColorStop(
          0,
          hexToRgba(node.accentColor, isSelected ? 0.45 : isInterestGlow ? 0.42 : isHub ? 0.3 : 0.26)
        );
        auraGrad.addColorStop(1, hexToRgba(node.accentColor, 0));
        ctx.fillStyle = auraGrad;
        ctx.beginPath();
        ctx.arc(screenX, screenY, auraR, 0, Math.PI * 2);
        ctx.fill();
      }

      // Soft contact shadow underneath for floating 3D volume
      ctx.fillStyle = 'rgba(0, 0, 0, 0.48)';
      ctx.beginPath();
      ctx.ellipse(screenX, screenY + ry * 0.32, rx * 0.94, ry * 0.82, 0, 0, Math.PI * 2);
      ctx.fill();

      // Main Frosted 3D Curved Pebble Gradient
      const bodyGrad = ctx.createRadialGradient(
        screenX - rx * 0.32,
        screenY - ry * 0.34,
        rx * 0.08,
        screenX,
        screenY,
        rx * 1.1
      );
      if (isHub) {
        bodyGrad.addColorStop(0, 'rgba(255,255,255,0.68)');
        bodyGrad.addColorStop(0.28, hexToRgba(node.accentColor, 0.95));
        bodyGrad.addColorStop(0.76, hexToRgba(node.accentColor, 0.52));
        bodyGrad.addColorStop(1, '#0c0d14');
      } else {
        bodyGrad.addColorStop(0, 'rgba(255,255,255,0.34)');
        bodyGrad.addColorStop(0.32, hexToRgba(node.accentColor, 0.42));
        bodyGrad.addColorStop(0.8, '#1b1d2b');
        bodyGrad.addColorStop(1, '#0c0d15');
      }

      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.ellipse(screenX, screenY, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();

      // Pebble Rim Border
      ctx.lineWidth = isSelected ? 2.4 : isHub ? 1.7 : 1.25;
      ctx.strokeStyle = isCompleted
        ? '#34d399'
        : isSelected || isHovered
        ? '#ffffff'
        : hexToRgba(node.accentColor, 0.72);
      ctx.stroke();

      // Frosted Top-Left Specular Glass Highlight Dome (Key Light)
      const specGrad = ctx.createLinearGradient(
        screenX - rx * 0.65,
        screenY - ry * 0.8,
        screenX + rx * 0.25,
        screenY + ry * 0.1
      );
      specGrad.addColorStop(0, 'rgba(255,255,255,0.68)');
      specGrad.addColorStop(0.5, 'rgba(255,255,255,0.16)');
      specGrad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = specGrad;
      ctx.beginPath();
      ctx.ellipse(
        screenX - rx * 0.18,
        screenY - ry * 0.34,
        rx * 0.58,
        ry * 0.31,
        -0.28,
        0,
        Math.PI * 2
      );
      ctx.fill();

      // Subtle Bottom-Right Reflected Rim Light for 3D depth separation
      ctx.save();
      ctx.strokeStyle = hexToRgba(node.accentColor, isHub || isSelected ? 0.58 : 0.35);
      ctx.lineWidth = Math.max(1, radiusPx * 0.08);
      ctx.beginPath();
      ctx.ellipse(screenX, screenY, rx * 0.86, ry * 0.84, 0, 0.25, 1.45);
      ctx.stroke();
      ctx.restore();

      // Crisp Center Symbol / Emoji inside Pebble
      const emojiSize = Math.max(10, Math.round(radiusPx * (isHub ? 0.82 : 0.85)));
      ctx.font = `${emojiSize}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(node.icon, screenX, screenY + 1);

      // High-Legibility Label Pill at All Zoom Levels
      const labelThreshold = zoom < 0.78 ? 0.64 : zoom > 1.25 ? 0.38 : 0.5;
      const showLabel = isHub || isSelected || isHovered || isInterestGlow || opacity > labelThreshold;
      if (showLabel) {
        const label =
          node.label.length > 26 && !isSelected ? `${node.label.slice(0, 25)}…` : node.label;
        const fontSize = Math.max(
          10,
          Math.round((isHub ? 12 : 10.5) * Math.min(1.18, Math.max(0.88, hit.scale)))
        );
        ctx.font = `${isHub || isSelected ? '600' : '500'} ${fontSize}px Inter, system-ui, sans-serif`;
        const textW = ctx.measureText(label).width;
        const padX = 7;
        const padY = 3;
        const pillW = textW + padX * 2;
        const pillH = fontSize + padY * 2;
        const pillX = screenX - pillW / 2;
        const pillY = screenY + ry + 5;

        // Subtle Obsidian Glass Label Backing so constellation lines never reduce readability
        ctx.fillStyle = isSelected || isHovered ? 'rgba(12, 14, 22, 0.92)' : 'rgba(9, 11, 18, 0.78)';
        ctx.strokeStyle = isSelected
          ? hexToRgba(node.accentColor, 0.8)
          : isHub
          ? 'rgba(255,255,255,0.14)'
          : 'rgba(255,255,255,0.08)';
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.roundRect(pillX, pillY, pillW, pillH, 6);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = isHub || isSelected || isHovered ? '#F5F6FA' : '#D4D5E2';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, screenX, pillY + pillH / 2 + 0.5);

        if (!isHub && (isSelected || isHovered)) {
          ctx.font = `600 8.5px ui-monospace, SFMono-Regular, monospace`;
          ctx.fillStyle = hexToRgba(node.accentColor, 0.95);
          ctx.textBaseline = 'top';
          ctx.fillText(node.kind.toUpperCase(), screenX, pillY + pillH + 3);
        }
      }

      ctx.restore();
    }

    ctx.restore();
  }, [graph, stars, yaw, pitch, zoom, matchingIds, interestNodeIds, selectedNodeId, hoveredNodeId, items, completedSet]);

  useEffect(() => {
    drawScene();
  }, [drawScene]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => drawScene());
    ro.observe(el);
    return () => ro.disconnect();
  }, [drawScene]);

  // Hit-testing from front-to-back (reverse of Painter's order)
  const hitTestNode = (clientX: number, clientY: number): WikiGraphNode3D | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const mx = clientX - rect.left;
    const my = clientY - rect.top;
    const hits = projectedHitsRef.current;
    for (let i = hits.length - 1; i >= 0; i--) {
      const h = hits[i];
      const dx = mx - h.screenX;
      const dy = my - h.screenY;
      const hitR = Math.max(16, h.radiusPx * 1.25);
      if (dx * dx + dy * dy <= hitR * hitR) {
        return h.node;
      }
    }
    return null;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0) return;
    cancelGlide();
    setAutoOrbit(false);
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      startYaw: cameraRef.current.yaw,
      startPitch: cameraRef.current.pitch,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const ds = dragRef.current;
    if (ds.active) {
      const dx = e.clientX - ds.startX;
      const dy = e.clientY - ds.startY;
      if (Math.hypot(dx, dy) > 4) ds.moved = true;
      setYaw(ds.startYaw + dx * 0.0065);
      setPitch(Math.max(-1.28, Math.min(1.28, ds.startPitch + dy * 0.0065)));
      return;
    }
    const hit = hitTestNode(e.clientX, e.clientY);
    setHoveredNodeId(hit ? hit.id : null);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const ds = dragRef.current;
    const wasDrag = ds.moved;
    ds.active = false;
    ds.moved = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    if (!wasDrag) {
      const hit = hitTestNode(e.clientX, e.clientY);
      if (hit) {
        focusNode3D(hit);
      } else {
        setSelectedNodeId(null);
      }
    }
  };

  return (
    <div
      ref={containerRef}
      data-testid="wikigraph-3d-cosmos"
      data-3d-nodes={graph.nodes.length}
      className="relative h-full w-full overflow-hidden bg-[#06070B] select-none"
    >
      {/* True 3D Interactive Canvas */}
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={() => {
          dragRef.current.active = false;
          setHoveredNodeId(null);
        }}
        className={`w-full h-full block touch-none ${
          hoveredNodeId ? 'cursor-pointer' : 'cursor-grab active:cursor-grabbing'
        }`}
      />

      {/* Subtle Top-Left 3D Cosmos Indicator */}
      <div className="absolute top-4 left-4 z-20 pointer-events-none flex items-center gap-2">
        <div className="px-3 py-1.5 rounded-xl bg-[#0D0E14]/82 border border-white/10 backdrop-blur-md">
          <div className="text-[11px] font-semibold tracking-wide text-[#ECECEF] flex items-center gap-2">
            <span>3D Knowledge Cosmos</span>
            <span className="text-[#666672] font-normal">·</span>
            <span className="text-[10px] font-mono text-[#9A9AA6]">
              {disciplines.length} disciplines · {items.length} nodes
            </span>
          </div>
          <div className="text-[10px] text-[#7A7A8B] mt-0.5">
            Drag to orbit in 3D · Scroll to zoom · Click any pebble to focus
          </div>
        </div>
      </div>

      {/* Top-Right Compact Zoom Controls */}
      <div className="absolute top-4 right-4 z-20 flex items-center gap-1 p-1 rounded-xl bg-[#0D0E14]/82 border border-white/10 backdrop-blur-md">
        <button
          type="button"
          aria-label="Zoom out"
          title="Zoom out"
          onClick={() =>
            glideTo(
              cameraRef.current.yaw,
              cameraRef.current.pitch,
              Math.max(0.5, Number((cameraRef.current.zoom - 0.18).toFixed(2))),
              240
            )
          }
          className="p-1.5 rounded-lg text-[#9A9AA6] hover:text-[#ECECEF] hover:bg-white/10 transition-colors"
        >
          <ZoomOut className="w-3.5 h-3.5" />
        </button>
        <span className="px-1.5 text-[11px] font-mono tabular-nums text-[#9A9AA6] min-w-[40px] text-center">
          {Math.round(zoom * 100)}%
        </span>
        <button
          type="button"
          aria-label="Zoom in"
          title="Zoom in"
          onClick={() =>
            glideTo(
              cameraRef.current.yaw,
              cameraRef.current.pitch,
              Math.min(2.2, Number((cameraRef.current.zoom + 0.18).toFixed(2))),
              240
            )
          }
          className="p-1.5 rounded-lg text-[#9A9AA6] hover:text-[#ECECEF] hover:bg-white/10 transition-colors"
        >
          <ZoomIn className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Focused Node Preview Card */}
      {selectedNode && selectedDiscipline && (
        <div className="absolute top-16 right-4 z-30 w-80 max-w-[calc(100%-2rem)] rounded-2xl border border-white/12 bg-[#12131A]/94 backdrop-blur-xl shadow-2xl p-4 space-y-3 text-[#ECECEF]">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border"
                style={{
                  backgroundColor: `${selectedDiscipline.accentColor}24`,
                  borderColor: `${selectedDiscipline.accentColor}55`,
                }}
              >
                <FluentEmoji emoji={selectedNode.icon} size={22} />
              </div>
              <div className="min-w-0">
                <div
                  className="text-[10px] font-mono uppercase tracking-wider font-semibold"
                  style={{ color: selectedDiscipline.accentColor }}
                >
                  {selectedDiscipline.name} · {selectedNode.kind}
                </div>
                <h4 className="text-sm font-semibold text-[#ECECEF] leading-snug">
                  {selectedNode.label}
                </h4>
              </div>
            </div>
            <button
              type="button"
              aria-label="Close preview card"
              onClick={() => setSelectedNodeId(null)}
              className="p-1 rounded-lg text-[#9A9AA6] hover:text-white hover:bg-white/10 shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <p className="text-xs text-[#9A9AA6] leading-relaxed">
            {selectedArticle ? selectedArticle.summary : selectedNode.subtitle}
          </p>

          {selectedArticle ? (
            <>
              <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono text-[#9A9AA6]">
                {selectedArticle.tags.map((t) => (
                  <span key={t} className="px-1.5 py-0.5 rounded bg-white/5 border border-white/8">
                    #{t}
                  </span>
                ))}
                {selectedArticle.lessons && selectedArticle.lessons.length > 0 && (
                  <span className="text-blue-400">· {selectedArticle.lessons.length} lessons</span>
                )}
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => onOpenArticle(selectedArticle.id)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium text-white hover:opacity-95 transition-opacity"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  <span>
                    {selectedArticle.kind === 'course' ? 'Open Course' : 'Read Article'}
                  </span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  title="Propose edit or expansion"
                  onClick={() => onProposeForArticle(selectedArticle)}
                  className="p-2 rounded-xl border border-white/12 bg-white/5 hover:bg-white/10 text-[#ECECEF] transition-colors"
                >
                  <PenLine className="w-3.5 h-3.5" />
                </button>
              </div>
            </>
          ) : (
            <div className="space-y-1.5 pt-1">
              <div className="text-[10px] font-mono uppercase tracking-wider text-[#7A7A8B]">
                Courses &amp; Articles in {selectedDiscipline.name}
              </div>
              <div className="max-h-36 overflow-y-auto space-y-1 pr-0.5">
                {items
                  .filter((it) => it.disciplineId === selectedDiscipline.id)
                  .map((it) => (
                    <button
                      key={it.id}
                      type="button"
                      onClick={() => onOpenArticle(it.id)}
                      className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-left text-xs text-[#ECECEF] transition-colors"
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <FluentEmoji emoji={it.icon} size={14} />
                        <span className="truncate">{it.title}</span>
                      </span>
                      <ArrowUpRight className="w-3 h-3 text-[#9A9AA6] shrink-0" />
                    </button>
                  ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Minimal Floating Bottom Control Bar */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 max-w-[calc(100%-2rem)]">
        <div className="flex flex-col items-center gap-2 px-3 py-2.5 rounded-2xl bg-[#0D0E14]/86 border border-white/10 backdrop-blur-xl shadow-2xl">
          <div className="flex flex-wrap items-center justify-center gap-1.5">
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 text-white text-[11px] font-medium">
              <Compass className="w-3.5 h-3.5 text-[var(--accent)]" />
              <span>3D Orbit</span>
            </span>

            <button
              type="button"
              onClick={() => setAutoOrbit((v) => !v)}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors ${
                autoOrbit
                  ? 'bg-[var(--accent)] text-white'
                  : 'text-[#9A9AA6] hover:text-white hover:bg-white/8'
              }`}
            >
              <Orbit className="w-3.5 h-3.5" />
              <span>Auto-Spin</span>
            </button>

            <button
              type="button"
              onClick={resetView}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium text-[#9A9AA6] hover:text-white hover:bg-white/8 transition-colors"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>

            <div className="h-4 w-px bg-white/10 mx-0.5 hidden sm:block" />

            {/* Compact Search Cosmos Input */}
            <div className="relative flex items-center">
              <Search className="w-3.5 h-3.5 text-[#7A7A8B] absolute left-2.5 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search 3D cosmos..."
                className="w-40 sm:w-48 pl-8 pr-6 py-1 rounded-lg bg-white/6 border border-white/10 text-[11px] text-[#ECECEF] placeholder-[#7A7A8B] outline-none focus:border-[var(--accent)]"
              />
              {search && (
                <button
                  type="button"
                  aria-label="Clear cosmos search"
                  onClick={() => setSearch('')}
                  className="absolute right-1.5 text-[#7A7A8B] hover:text-white"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>

          {/* Clickable Discipline Filter Pills (Orbit Straight to Discipline in 3D) */}
          <div className="flex flex-wrap items-center justify-center gap-1">
            <button
              type="button"
              onClick={() => handleDisciplinePill('all')}
              className={`px-2 py-0.5 rounded-md text-[11px] font-medium transition-colors ${
                focusedDisc === 'all'
                  ? 'bg-white/15 text-white'
                  : 'text-[#9A9AA6] hover:text-white hover:bg-white/8'
              }`}
            >
              All
            </button>
            {interestNodeIds.size > 0 && (
              <button
                type="button"
                onClick={() => handleDisciplinePill('interests')}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium transition-colors ${
                  focusedDisc === 'interests'
                    ? 'bg-[var(--accent)] text-white'
                    : 'text-[#ECECEF] bg-white/10 hover:bg-white/18'
                }`}
              >
                <span>My Interests</span>
              </button>
            )}
            {disciplines.map((d) => {
              const active = focusedDisc === d.id;
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => handleDisciplinePill(d.id)}
                  className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-medium transition-colors ${
                    active
                      ? 'bg-white/15 text-white'
                      : 'text-[#9A9AA6] hover:text-white hover:bg-white/8'
                  }`}
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: d.accentColor }}
                  />
                  <span>{d.name.split(' ')[0]}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
