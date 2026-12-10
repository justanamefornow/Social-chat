import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Download,
  Eraser,
  Feather,
  Grid3X3,
  Highlighter,
  Maximize2,
  Minimize2,
  Pen,
  PenTool,
  Pencil,
  Redo2,
  Rows3,
  Square,
  Trash2,
  Undo2,
} from 'lucide-react';
import {
  WhiteboardBackground,
  WhiteboardBrushTip,
  WhiteboardData,
  WhiteboardPoint,
  WhiteboardStroke,
} from '../../types/workspace';
import { uid } from '../../utils/id';

const BRUSH_TOOLS: {
  id: WhiteboardBrushTip;
  label: string;
  icon: React.ReactNode;
}[] = [
  { id: 'pen', label: 'Fine Pen', icon: <Pen className="w-3.5 h-3.5" /> },
  { id: 'marker', label: 'Soft Marker', icon: <PenTool className="w-3.5 h-3.5" /> },
  { id: 'pencil', label: 'Pencil / Chalk', icon: <Pencil className="w-3.5 h-3.5" /> },
  { id: 'highlighter', label: 'Highlighter', icon: <Highlighter className="w-3.5 h-3.5" /> },
  { id: 'calligraphy', label: 'Calligraphy', icon: <Feather className="w-3.5 h-3.5" /> },
  { id: 'eraser', label: 'Eraser', icon: <Eraser className="w-3.5 h-3.5" /> },
];

const PALETTE_SWATCHES = [
  { label: 'Chalk White', hex: '#ECECEF' },
  { label: 'Obsidian Ink', hex: '#18181B' },
  { label: 'Cobalt Blue', hex: '#3B82F6' },
  { label: 'Electric Violet', hex: '#8B5CF6' },
  { label: 'Emerald', hex: '#10B981' },
  { label: 'Amber Gold', hex: '#F59E0B' },
  { label: 'Rose Red', hex: '#F43F5E' },
  { label: 'Cyan', hex: '#06B6D4' },
  { label: 'Fuchsia', hex: '#EC4899' },
  { label: 'Slate', hex: '#64748B' },
];

const BACKGROUNDS: { id: WhiteboardBackground; label: string; icon: React.ReactNode }[] = [
  { id: 'blank', label: 'Blank', icon: <Square className="w-3.5 h-3.5" /> },
  { id: 'dots', label: 'Dot Grid', icon: <Grid3X3 className="w-3.5 h-3.5" /> },
  { id: 'lined', label: 'Lined', icon: <Rows3 className="w-3.5 h-3.5" /> },
];

// Deterministic hash for textured pencil grain so strokes never jitter on redraw
function hashGrain(i: number, seed: number): number {
  const x = Math.sin(i * 12.9898 + seed * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

function drawStrokeOnCtx(
  ctx: CanvasRenderingContext2D,
  stroke: WhiteboardStroke,
  w: number,
  h: number
) {
  const pts = stroke.points;
  if (!pts || pts.length === 0) return;

  ctx.save();
  const baseSize = Math.max(1, stroke.size);

  if (stroke.tip === 'eraser') {
    ctx.globalCompositeOperation = 'destination-out';
    ctx.strokeStyle = 'rgba(0,0,0,1)';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = baseSize * 2.4;
    ctx.beginPath();
    ctx.moveTo(pts[0].x * w, pts[0].y * h);
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(pts[i].x * w, pts[i].y * h);
    }
    ctx.stroke();
    ctx.restore();
    return;
  }

  ctx.globalCompositeOperation = 'source-over';
  ctx.strokeStyle = stroke.color;
  ctx.fillStyle = stroke.color;

  if (stroke.tip === 'highlighter') {
    ctx.globalAlpha = 0.28;
    ctx.lineCap = 'butt';
    ctx.lineJoin = 'round';
    ctx.lineWidth = baseSize * 2.8;
    ctx.beginPath();
    ctx.moveTo(pts[0].x * w, pts[0].y * h);
    for (let i = 1; i < pts.length; i++) {
      const prev = pts[i - 1];
      const curr = pts[i];
      const mx = ((prev.x + curr.x) / 2) * w;
      const my = ((prev.y + curr.y) / 2) * h;
      ctx.quadraticCurveTo(prev.x * w, prev.y * h, mx, my);
    }
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (stroke.tip === 'pencil') {
    ctx.globalAlpha = 0.72;
    const seed = stroke.id.charCodeAt(stroke.id.length - 1) || 7;
    const spread = Math.max(1.2, baseSize * 0.65);
    for (let i = 1; i < pts.length; i++) {
      const x0 = pts[i - 1].x * w;
      const y0 = pts[i - 1].y * h;
      const x1 = pts[i].x * w;
      const y1 = pts[i].y * h;
      const dist = Math.hypot(x1 - x0, y1 - y0);
      const steps = Math.max(1, Math.ceil(dist / 2));
      const p = pts[i].pressure || 0.5;
      for (let s = 0; s < steps; s++) {
        const t = s / steps;
        const cx = x0 + (x1 - x0) * t;
        const cy = y0 + (y1 - y0) * t;
        const grains = Math.max(3, Math.round(baseSize * 1.1));
        for (let g = 0; g < grains; g++) {
          const idx = i * 31 + s * 7 + g;
          const ox = (hashGrain(idx, seed) - 0.5) * spread * (0.8 + p * 0.7);
          const oy = (hashGrain(idx + 17, seed) - 0.5) * spread * (0.8 + p * 0.7);
          const r = 0.55 + hashGrain(idx + 53, seed) * Math.max(0.8, baseSize * 0.22);
          ctx.fillRect(cx + ox, cy + oy, r, r);
        }
      }
    }
    ctx.restore();
    return;
  }

  if (stroke.tip === 'calligraphy') {
    const nibAngle = -Math.PI / 5; // 36 deg fountain nib
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let i = 1; i < pts.length; i++) {
      const x0 = pts[i - 1].x * w;
      const y0 = pts[i - 1].y * h;
      const x1 = pts[i].x * w;
      const y1 = pts[i].y * h;
      const moveAngle = Math.atan2(y1 - y0, x1 - x0);
      const sinDiff = Math.abs(Math.sin(moveAngle - nibAngle));
      const pressure = 0.6 + (pts[i].pressure || 0.5) * 0.85;
      const width = Math.max(1, baseSize * (0.35 + 1.45 * sinDiff) * pressure);
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  // Fine Pen & Soft Marker
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (stroke.tip === 'marker') {
    ctx.globalAlpha = 0.9;
    ctx.shadowColor = stroke.color;
    ctx.shadowBlur = Math.max(1.5, baseSize * 0.22);
  }

  if (pts.length === 1) {
    const r = (baseSize * (stroke.tip === 'marker' ? 1.5 : 1)) / 2;
    ctx.beginPath();
    ctx.arc(pts[0].x * w, pts[0].y * h, Math.max(1, r), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  for (let i = 1; i < pts.length; i++) {
    const prev = pts[i - 1];
    const curr = pts[i];
    const pressure = 0.65 + (curr.pressure || 0.5) * 0.75;
    const mult = stroke.tip === 'marker' ? 1.55 : 0.95;
    ctx.lineWidth = Math.max(1, baseSize * mult * pressure);
    ctx.beginPath();
    ctx.moveTo(prev.x * w, prev.y * h);
    ctx.lineTo(curr.x * w, curr.y * h);
    ctx.stroke();
  }

  ctx.restore();
}

function drawBackground(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  bg: WhiteboardBackground,
  isDark: boolean
) {
  ctx.fillStyle = isDark ? '#141418' : '#FFFFFF';
  ctx.fillRect(0, 0, w, h);

  if (bg === 'dots') {
    ctx.fillStyle = isDark ? 'rgba(236, 236, 239, 0.14)' : 'rgba(24, 24, 27, 0.14)';
    const gap = 22;
    for (let y = gap; y < h; y += gap) {
      for (let x = gap; x < w; x += gap) {
        ctx.beginPath();
        ctx.arc(x, y, 1.1, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (bg === 'lined') {
    ctx.strokeStyle = isDark ? 'rgba(236, 236, 239, 0.08)' : 'rgba(24, 24, 27, 0.08)';
    ctx.lineWidth = 1;
    const gap = 28;
    ctx.beginPath();
    for (let y = gap; y < h; y += gap) {
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(w, y + 0.5);
    }
    ctx.stroke();
  }
}

interface WhiteboardBlockProps {
  data?: WhiteboardData;
  onChange: (next: WhiteboardData) => void;
  readOnly?: boolean;
  compact?: boolean;
  title?: string;
}

export const WhiteboardBlock: React.FC<WhiteboardBlockProps> = ({
  data,
  onChange,
  readOnly = false,
  compact = false,
  title = 'Whiteboard Canvas',
}) => {
  const [isDark, setIsDark] = useState<boolean>(() =>
    typeof document !== 'undefined' && document.documentElement.classList.contains('dark')
  );
  const [tool, setTool] = useState<WhiteboardBrushTip>('pen');
  const [color, setColor] = useState<string>(() =>
    typeof document !== 'undefined' && document.documentElement.classList.contains('dark')
      ? '#ECECEF'
      : '#18181B'
  );
  const [size, setSize] = useState<number>(3.5);
  const [background, setBackground] = useState<WhiteboardBackground>(data?.background || 'dots');
  const [strokes, setStrokes] = useState<WhiteboardStroke[]>(data?.strokes || []);
  const [redoStack, setRedoStack] = useState<WhiteboardStroke[]>([]);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const inkCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const activeStrokeRef = useRef<WhiteboardStroke | null>(null);
  const strokesRef = useRef<WhiteboardStroke[]>(strokes);
  strokesRef.current = strokes;

  // Sync external updates (e.g., Undo/Redo from workspace store)
  useEffect(() => {
    if (data?.strokes && data.strokes !== strokesRef.current) {
      setStrokes(data.strokes);
    }
    if (data?.background && data.background !== background) {
      setBackground(data.background);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data?.strokes, data?.background]);

  // Observe light/dark theme class changes
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const obs = new MutationObserver(() => {
      const dark = document.documentElement.classList.contains('dark');
      setIsDark(dark);
    });
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => obs.disconnect();
  }, []);

  const renderCanvas = useCallback(
    (strokeList: WhiteboardStroke[], liveStroke: WhiteboardStroke | null = null) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cw = Math.round(rect.width * dpr);
      const ch = Math.round(rect.height * dpr);

      if (canvas.width !== cw || canvas.height !== ch) {
        canvas.width = cw;
        canvas.height = ch;
      }

      if (!inkCanvasRef.current) {
        inkCanvasRef.current = document.createElement('canvas');
      }
      const ink = inkCanvasRef.current;
      if (ink.width !== cw || ink.height !== ch) {
        ink.width = cw;
        ink.height = ch;
      }

      const ctx = canvas.getContext('2d');
      const inkCtx = ink.getContext('2d');
      if (!ctx || !inkCtx) return;

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawBackground(ctx, rect.width, rect.height, background, isDark);
      ctx.restore();

      inkCtx.save();
      inkCtx.setTransform(1, 0, 0, 1, 0, 0);
      inkCtx.clearRect(0, 0, cw, ch);
      inkCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

      for (const s of strokeList) {
        drawStrokeOnCtx(inkCtx, s, rect.width, rect.height);
      }
      if (liveStroke) {
        drawStrokeOnCtx(inkCtx, liveStroke, rect.width, rect.height);
      }
      inkCtx.restore();

      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(ink, 0, 0);
      ctx.restore();
    },
    [background, isDark]
  );

  // Redraw on resize, fullscreen toggle, stroke change, or theme change
  useEffect(() => {
    renderCanvas(strokes, activeStrokeRef.current);
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => {
      renderCanvas(strokesRef.current, activeStrokeRef.current);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [strokes, background, isDark, isFullscreen, renderCanvas]);

  const persist = useCallback(
    (nextStrokes: WhiteboardStroke[], nextBg: WhiteboardBackground) => {
      let snapshotDataUrl: string | undefined;
      try {
        snapshotDataUrl = canvasRef.current?.toDataURL('image/png');
      } catch {
        snapshotDataUrl = undefined;
      }
      onChange({
        strokes: nextStrokes,
        background: nextBg,
        snapshotDataUrl,
      });
    },
    [onChange]
  );

  const getNormalizedPoint = (e: React.PointerEvent<HTMLCanvasElement>): WhiteboardPoint => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
    const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / Math.max(1, rect.height)));
    const pressure = e.pressure && e.pressure > 0 ? e.pressure : 0.5;
    return { x, y, pressure };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (readOnly || e.button === 2) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getNormalizedPoint(e);
    const nextStroke: WhiteboardStroke = {
      id: uid('strk'),
      tip: tool,
      color,
      size,
      points: [pt],
    };
    activeStrokeRef.current = nextStroke;
    renderCanvas(strokesRef.current, nextStroke);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!activeStrokeRef.current) return;
    e.preventDefault();
    const pt = getNormalizedPoint(e);
    const pts = activeStrokeRef.current.points;
    const last = pts[pts.length - 1];
    if (last && Math.hypot(pt.x - last.x, pt.y - last.y) < 0.0012) return;
    pts.push(pt);
    renderCanvas(strokesRef.current, activeStrokeRef.current);
  };

  const finishStroke = () => {
    const finished = activeStrokeRef.current;
    if (!finished) return;
    activeStrokeRef.current = null;
    const nextStrokes = [...strokesRef.current, finished];
    setStrokes(nextStrokes);
    setRedoStack([]);
    renderCanvas(nextStrokes, null);
    persist(nextStrokes, background);
  };

  const handleUndo = () => {
    if (strokes.length === 0) return;
    const popped = strokes[strokes.length - 1];
    const next = strokes.slice(0, -1);
    setStrokes(next);
    setRedoStack((r) => [popped, ...r]);
    renderCanvas(next, null);
    persist(next, background);
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const [restored, ...rest] = redoStack;
    const next = [...strokes, restored];
    setStrokes(next);
    setRedoStack(rest);
    renderCanvas(next, null);
    persist(next, background);
  };

  const handleClear = () => {
    if (strokes.length === 0) return;
    setRedoStack([]);
    setStrokes([]);
    renderCanvas([], null);
    persist([], background);
  };

  const handleBackgroundChange = (nextBg: WhiteboardBackground) => {
    setBackground(nextBg);
    setTimeout(() => {
      renderCanvas(strokesRef.current, null);
      persist(strokesRef.current, nextBg);
    }, 0);
  };

  const handleExportPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `${title.toLowerCase().replace(/\s+/g, '-') || 'whiteboard'}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const shell = (
    <div
      className={`rounded-2xl border border-neutral-200 dark:border-[#27272E] bg-white dark:bg-[#151518] shadow-xs overflow-hidden flex flex-col ${
        isFullscreen ? 'w-full h-full max-w-[1440px] max-h-[92vh]' : 'my-2'
      }`}
    >
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b border-neutral-200 dark:border-[#27272E] bg-neutral-50/80 dark:bg-[#1A1A1F]">
        {/* Left: Brush Tips */}
        <div className="flex items-center gap-1 flex-wrap">
          <span className="text-[11px] font-semibold text-neutral-500 dark:text-[#9A9AA6] mr-1.5 hidden sm:inline">
            {title}
          </span>
          {!readOnly &&
            BRUSH_TOOLS.map((bt) => {
              const active = tool === bt.id;
              return (
                <button
                  key={bt.id}
                  type="button"
                  title={bt.label}
                  aria-label={bt.label}
                  onClick={() => setTool(bt.id)}
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs transition-colors ${
                    active
                      ? 'bg-[var(--accent)] text-white font-medium shadow-xs'
                      : 'text-neutral-600 dark:text-[#9A9AA6] hover:bg-neutral-200/70 dark:hover:bg-[#232329] hover:text-neutral-900 dark:hover:text-[#ECECEF]'
                  }`}
                >
                  {bt.icon}
                  {isFullscreen && <span className="hidden md:inline">{bt.label}</span>}
                </button>
              );
            })}
        </div>

        {/* Center: Colors & Stroke Size */}
        {!readOnly && (
          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-1">
              {PALETTE_SWATCHES.map((sw) => (
                <button
                  key={sw.hex}
                  type="button"
                  title={sw.label}
                  aria-label={`Color ${sw.label}`}
                  onClick={() => {
                    setColor(sw.hex);
                    if (tool === 'eraser') setTool('pen');
                  }}
                  className={`w-4 h-4 rounded-full border transition-transform ${
                    color.toLowerCase() === sw.hex.toLowerCase() && tool !== 'eraser'
                      ? 'scale-125 ring-2 ring-[var(--accent)] border-white dark:border-[#151518]'
                      : 'border-neutral-300 dark:border-neutral-600 hover:scale-110'
                  }`}
                  style={{ backgroundColor: sw.hex }}
                />
              ))}
              <label
                title="Custom color"
                className="relative w-5 h-5 rounded-full border border-neutral-300 dark:border-[#3A3A44] overflow-hidden cursor-pointer flex items-center justify-center ml-0.5"
                style={{
                  background:
                    'conic-gradient(from 0deg, #f43f5e, #f59e0b, #10b981, #3b82f6, #8b5cf6, #f43f5e)',
                }}
              >
                <input
                  type="color"
                  aria-label="Custom brush color"
                  value={color}
                  onChange={(e) => {
                    setColor(e.target.value);
                    if (tool === 'eraser') setTool('pen');
                  }}
                  className="opacity-0 absolute inset-0 cursor-pointer"
                />
              </label>
            </div>

            <div className="flex items-center gap-1.5 pl-1 border-l border-neutral-200 dark:border-[#27272E]">
              <input
                type="range"
                aria-label="Stroke size"
                min={1}
                max={24}
                step={0.5}
                value={size}
                onChange={(e) => setSize(Number(e.target.value))}
                className="w-16 accent-[var(--accent)] cursor-pointer"
              />
              <span className="text-[10px] font-mono tabular-nums text-neutral-500 dark:text-[#9A9AA6] w-6">
                {size}px
              </span>
            </div>
          </div>
        )}

        {/* Right: Background, Undo/Redo, Clear, Export PNG, Fullscreen */}
        <div className="flex items-center gap-1">
          {!readOnly && (
            <>
              <div className="flex items-center rounded-lg bg-neutral-200/60 dark:bg-[#232329] p-0.5">
                {BACKGROUNDS.map((bg) => (
                  <button
                    key={bg.id}
                    type="button"
                    title={`Background: ${bg.label}`}
                    aria-label={`Background ${bg.label}`}
                    onClick={() => handleBackgroundChange(bg.id)}
                    className={`p-1 rounded-md transition-colors ${
                      background === bg.id
                        ? 'bg-white dark:bg-[#151518] text-neutral-900 dark:text-[#ECECEF] shadow-xs'
                        : 'text-neutral-500 dark:text-[#9A9AA6] hover:text-neutral-900 dark:hover:text-[#ECECEF]'
                    }`}
                  >
                    {bg.icon}
                  </button>
                ))}
              </div>

              <button
                type="button"
                title="Undo stroke"
                aria-label="Undo stroke"
                disabled={strokes.length === 0}
                onClick={handleUndo}
                className="p-1.5 rounded-lg text-neutral-500 dark:text-[#9A9AA6] hover:bg-neutral-200/70 dark:hover:bg-[#232329] disabled:opacity-30"
              >
                <Undo2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                title="Redo stroke"
                aria-label="Redo stroke"
                disabled={redoStack.length === 0}
                onClick={handleRedo}
                className="p-1.5 rounded-lg text-neutral-500 dark:text-[#9A9AA6] hover:bg-neutral-200/70 dark:hover:bg-[#232329] disabled:opacity-30"
              >
                <Redo2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                title="Clear canvas"
                aria-label="Clear canvas"
                disabled={strokes.length === 0}
                onClick={handleClear}
                className="p-1.5 rounded-lg text-neutral-500 hover:text-red-500 hover:bg-neutral-200/70 dark:hover:bg-[#232329] disabled:opacity-30"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </>
          )}

          <button
            type="button"
            title="Export PNG"
            aria-label="Export PNG"
            onClick={handleExportPng}
            className="p-1.5 rounded-lg text-neutral-500 dark:text-[#9A9AA6] hover:bg-neutral-200/70 dark:hover:bg-[#232329] hover:text-neutral-900 dark:hover:text-[#ECECEF]"
          >
            <Download className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            title={isFullscreen ? 'Exit Fullscreen' : 'Expand Fullscreen'}
            aria-label={isFullscreen ? 'Exit Fullscreen' : 'Expand Fullscreen'}
            onClick={() => setIsFullscreen((f) => !f)}
            className="p-1.5 rounded-lg text-neutral-500 dark:text-[#9A9AA6] hover:bg-neutral-200/70 dark:hover:bg-[#232329] hover:text-neutral-900 dark:hover:text-[#ECECEF]"
          >
            {isFullscreen ? (
              <Minimize2 className="w-3.5 h-3.5" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Drawing Surface */}
      <div
        ref={containerRef}
        className={`relative w-full select-none ${
          isFullscreen ? 'flex-1 min-h-[420px]' : compact ? 'h-[280px]' : 'h-[360px]'
        }`}
      >
        <canvas
          ref={canvasRef}
          data-testid="whiteboard-canvas"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishStroke}
          onPointerCancel={finishStroke}
          className={`w-full h-full block touch-none ${
            readOnly
              ? 'cursor-default'
              : tool === 'eraser'
              ? 'cursor-cell'
              : 'cursor-crosshair'
          }`}
        />

        {strokes.length === 0 && !readOnly && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <span className="text-xs text-neutral-400 dark:text-[#666672] bg-white/80 dark:bg-[#141418]/80 px-3 py-1.5 rounded-full border border-neutral-200/80 dark:border-[#27272E]">
              Draw with mouse, touch, or stylus — pressure &amp; 6 brushes supported
            </span>
          </div>
        )}

        <div className="pointer-events-none absolute bottom-2 right-3 text-[10px] font-mono tabular-nums text-neutral-400 dark:text-[#666672]">
          {strokes.length} {strokes.length === 1 ? 'stroke' : 'strokes'} · {tool}
        </div>
      </div>
    </div>
  );

  if (isFullscreen) {
    return (
      <div
        className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 sm:p-6"
        onClick={(e) => {
          if (e.target === e.currentTarget) setIsFullscreen(false);
        }}
      >
        {shell}
      </div>
    );
  }

  return shell;
};
