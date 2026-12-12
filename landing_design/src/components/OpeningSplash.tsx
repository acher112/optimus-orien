import React, { useEffect, useRef } from 'react';
import { ArrowRight, Building2, GraduationCap } from 'lucide-react';
import {
  AudienceMode,
  buildDotPalette,
  DualThemeState,
  getThemeBackground,
  hexToRgba,
} from '../types/theme';

interface OpeningSplashProps {
  mode: AudienceMode;
  themes: DualThemeState;
  onSelectMode: (mode: AudienceMode) => void;
}

interface Particle {
  baseAngle: number;
  baseRadius: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  colorIndex: number;
  alpha: number;
  orbitSpeed: number;
  angle: number;
}

interface SingularityPulse {
  x: number;
  y: number;
  createdAt: number;
  duration: number;
}

interface DragWakePoint {
  x: number;
  y: number;
  vx: number;
  vy: number;
  createdAt: number;
  duration: number;
}

export const OpeningSplash: React.FC<OpeningSplashProps> = ({ mode, themes, onSelectMode }) => {
  const sectionRef = useRef<HTMLElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const modeRef = useRef<AudienceMode>(mode);
  const themesRef = useRef<DualThemeState>(themes);
  const pulsesRef = useRef<SingularityPulse[]>([]);
  const dragWakeRef = useRef<DragWakePoint[]>([]);
  const pointerRef = useRef<{
    x: number;
    y: number;
    prevX: number;
    prevY: number;
    active: boolean;
    dragging: boolean;
  }>({
    x: 0,
    y: 0,
    prevX: 0,
    prevY: 0,
    active: false,
    dragging: false,
  });

  useEffect(() => {
    themesRef.current = themes;
  }, [themes]);

  useEffect(() => {
    modeRef.current = mode;
    const section = sectionRef.current;
    if (section) {
      pulsesRef.current.push({
        x: section.clientWidth / 2,
        y: section.clientHeight / 2,
        createdAt: performance.now(),
        duration: 1100,
      });
    }
  }, [mode]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const section = sectionRef.current;
    if (!canvas || !section) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width = section.clientWidth;
    let height = section.clientHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const buildParticles = (w: number, h: number): Particle[] => {
      const isMobile = w < 768;
      const total = isMobile ? 360 : 860;
      const goldenAngle = Math.PI * (3 - Math.sqrt(5));
      const maxRadius = Math.min(w, h) * 0.475;
      const minRadius = Math.min(w, h) * 0.085;
      const cx = w / 2;
      const cy = h / 2;
      const list: Particle[] = [];

      for (let i = 0; i < total; i++) {
        const seedA = Math.sin(i * 12.9898) * 43758.5453;
        const randA = seedA - Math.floor(seedA);
        const seedB = Math.sin(i * 78.233) * 43758.5453;
        const randB = seedB - Math.floor(seedB);
        const seedC = Math.sin(i * 39.425) * 43758.5453;
        const randC = seedC - Math.floor(seedC);

        const t = (i + 0.5) / total;
        const baseRadius = (minRadius + Math.sqrt(t) * maxRadius) * (0.86 + randA * 0.28);
        const baseAngle = i * goldenAngle + (randB - 0.5) * 0.45;
        const x = cx + Math.cos(baseAngle) * baseRadius;
        const y = cy + Math.sin(baseAngle) * baseRadius;

        const edgeFade = Math.max(0.32, 1 - baseRadius / (maxRadius * 1.32));
        const alpha = Number((edgeFade * (0.55 + randA * 0.42)).toFixed(2));
        const orbitSpeed = (0.00022 + (1 - t) * 0.00042) * (prefersReducedMotion ? 0.15 : 1);

        list.push({
          baseAngle,
          baseRadius,
          x,
          y,
          vx: 0,
          vy: 0,
          size: isMobile ? 1.1 + randC * 1.8 : 1.0 + randC * 2.0,
          colorIndex: i % 4,
          alpha,
          orbitSpeed,
          angle: baseAngle,
        });
      }
      return list;
    };

    let particles = buildParticles(width, height);

    const resize = () => {
      if (!section || !canvas) return;
      width = section.clientWidth;
      height = section.clientHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      particles = buildParticles(width, height);
    };

    resize();
    window.addEventListener('resize', resize);

    let rafId = 0;
    let lastTime = performance.now();

    const render = (now: number) => {
      const dt = Math.min(now - lastTime, 32);
      lastTime = now;

      ctx.clearRect(0, 0, width, height);

      const cx = width / 2;
      const cy = height / 2;
      const activeTheme = themesRef.current[modeRef.current];
      const activePalette = buildDotPalette(activeTheme);

      const activePulses = pulsesRef.current.filter((p) => now - p.createdAt < p.duration);
      pulsesRef.current = activePulses;

      const activeWake = dragWakeRef.current.filter((w) => now - w.createdAt < w.duration);
      dragWakeRef.current = activeWake;

      if (activeWake.length > 1) {
        for (let i = 1; i < activeWake.length; i++) {
          const prev = activeWake[i - 1];
          const curr = activeWake[i];
          const age = (now - curr.createdAt) / curr.duration;
          const dist = Math.hypot(curr.x - prev.x, curr.y - prev.y);
          if (dist < 120) {
            ctx.beginPath();
            ctx.moveTo(prev.x, prev.y);
            ctx.lineTo(curr.x, curr.y);
            ctx.strokeStyle = hexToRgba(activeTheme.primary, (1 - age) * 0.36);
            ctx.lineWidth = (1 - age) * 6 + 1;
            ctx.lineCap = 'round';
            ctx.stroke();
          }
        }
      }

      for (const pulse of activePulses) {
        const progress = (now - pulse.createdAt) / pulse.duration;
        const ringRadius = (1 - progress) * 95 + 14;
        ctx.beginPath();
        ctx.arc(pulse.x, pulse.y, ringRadius, 0, Math.PI * 2);
        ctx.strokeStyle = hexToRgba(activeTheme.primary, (1 - progress) * 0.28);
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      for (const p of particles) {
        p.angle += p.orbitSpeed * dt;
        const targetX = cx + Math.cos(p.angle) * p.baseRadius;
        const targetY = cy + Math.sin(p.angle) * p.baseRadius;

        p.vx += (targetX - p.x) * 0.032;
        p.vy += (targetY - p.y) * 0.032;

        if (pointerRef.current.active) {
          const dx = pointerRef.current.x - p.x;
          const dy = pointerRef.current.y - p.y;
          const distSq = dx * dx + dy * dy;
          const radiusLimit = pointerRef.current.dragging ? 220 : 170;
          if (distSq > 25 && distSq < radiusLimit * radiusLimit) {
            const dist = Math.sqrt(distSq);
            const strength = pointerRef.current.dragging ? 1.1 : 0.48;
            const pull = (1 - dist / radiusLimit) * strength;
            p.vx += (dx / dist) * pull - (dy / dist) * pull * 0.55;
            p.vy += (dy / dist) * pull + (dx / dist) * pull * 0.55;
          }
        }

        for (const wake of activeWake) {
          const ageFactor = 1 - (now - wake.createdAt) / wake.duration;
          const dx = wake.x - p.x;
          const dy = wake.y - p.y;
          const distSq = dx * dx + dy * dy;
          const influenceR = 165;
          if (distSq < influenceR * influenceR) {
            const dist = Math.sqrt(distSq) || 1;
            const falloff = (1 - dist / influenceR) * ageFactor;
            p.vx += wake.vx * falloff * 0.14 + (dx / dist) * falloff * 0.55 - (dy / dist) * falloff * 0.5;
            p.vy += wake.vy * falloff * 0.14 + (dy / dist) * falloff * 0.55 + (dx / dist) * falloff * 0.5;
          }
        }

        for (const pulse of activePulses) {
          const elapsed = now - pulse.createdAt;
          const progress = elapsed / pulse.duration;
          const dx = pulse.x - p.x;
          const dy = pulse.y - p.y;
          const dist = Math.sqrt(dx * dx + dy * dy) || 1;
          const maxInfluence = Math.max(width, height) * 0.65;

          if (dist < maxInfluence) {
            const falloff = 1 - dist / maxInfluence;
            if (progress < 0.45) {
              const strength = falloff * (1 - progress / 0.45) * 2.4;
              p.vx += (dx / dist) * strength - (dy / dist) * strength * 0.85;
              p.vy += (dy / dist) * strength + (dx / dist) * strength * 0.85;
            } else {
              const release = falloff * ((progress - 0.45) / 0.55) * 0.65;
              p.vx -= (dx / dist) * release * 0.5;
              p.vy -= (dy / dist) * release * 0.5;
            }
          }
        }

        p.vx *= 0.88;
        p.vy *= 0.88;
        p.x += p.vx;
        p.y += p.vy;

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fillStyle = activePalette[p.colorIndex];
        ctx.globalAlpha = p.alpha;
        ctx.fill();
      }

      ctx.globalAlpha = 1;
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  const getLocalCoords = (clientX: number, clientY: number) => {
    const section = sectionRef.current;
    if (!section) return { x: 0, y: 0 };
    const rect = section.getBoundingClientRect();
    return {
      x: clientX - rect.left,
      y: clientY - rect.top,
    };
  };

  const triggerBlackHoleAt = (clientX: number, clientY: number) => {
    const { x, y } = getLocalCoords(clientX, clientY);
    pulsesRef.current.push({
      x,
      y,
      createdAt: performance.now(),
      duration: 1400,
    });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const { x, y } = getLocalCoords(e.clientX, e.clientY);
    pointerRef.current = {
      x,
      y,
      prevX: x,
      prevY: y,
      active: true,
      dragging: true,
    };
    triggerBlackHoleAt(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const { x, y } = getLocalCoords(e.clientX, e.clientY);
    const vx = x - pointerRef.current.x;
    const vy = y - pointerRef.current.y;

    pointerRef.current = {
      ...pointerRef.current,
      prevX: pointerRef.current.x,
      prevY: pointerRef.current.y,
      x,
      y,
      active: true,
    };

    if (pointerRef.current.dragging || e.pointerType === 'touch') {
      dragWakeRef.current.push({
        x,
        y,
        vx: Math.max(-28, Math.min(28, vx)),
        vy: Math.max(-28, Math.min(28, vy)),
        createdAt: performance.now(),
        duration: 850,
      });
      if (dragWakeRef.current.length > 36) {
        dragWakeRef.current.shift();
      }
    }
  };

  const handlePointerUp = () => {
    pointerRef.current.dragging = false;
  };

  const teacherTheme = themes.teachers;
  const schoolTheme = themes.schools;

  return (
    <section
      id="top"
      ref={sectionRef}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onPointerLeave={() => {
        pointerRef.current.active = false;
        pointerRef.current.dragging = false;
      }}
      className="relative bg-white min-h-[calc(100vh-4rem)] flex items-center justify-center overflow-hidden px-4 py-12 select-none"
    >
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full pointer-events-none"
        aria-hidden="true"
      />

      <div
        onPointerDown={handlePointerDown}
        className="relative z-10 w-full max-w-[780px] aspect-square max-h-[88vh] rounded-full flex flex-col items-center justify-center text-center gap-6 px-4 touch-none cursor-crosshair"
      >
        <h1 className="font-display text-4xl sm:text-5xl md:text-6xl font-bold tracking-[0.06em] text-[#0A0A0A] uppercase pointer-events-none">
          OPTIMUS ORIEN
        </h1>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onSelectMode('teachers');
            }}
            style={
              mode === 'teachers'
                ? {
                    background: getThemeBackground(teacherTheme),
                    boxShadow: `0 12px 30px ${hexToRgba(teacherTheme.primary, 0.34)}`,
                  }
                : { borderColor: hexToRgba(teacherTheme.primary, 0.35) }
            }
            className={`inline-flex items-center justify-center gap-2 rounded-full font-semibold text-sm sm:text-base px-6 py-3.5 transition-all duration-200 hover:-translate-y-0.5 cursor-pointer whitespace-nowrap shrink-0 ${
              mode === 'teachers'
                ? 'text-white'
                : 'bg-white/95 border-2 text-[#1E1B4B] hover:bg-slate-50'
            }`}
          >
            <GraduationCap className="w-4 h-4" />
            <span>For Independent Teachers</span>
            <ArrowRight className="w-4 h-4 stroke-[2.2]" />
          </button>

          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onSelectMode('schools');
            }}
            style={
              mode === 'schools'
                ? {
                    background: getThemeBackground(schoolTheme),
                    boxShadow: `0 12px 30px ${hexToRgba(schoolTheme.primary, 0.34)}`,
                  }
                : { borderColor: hexToRgba(schoolTheme.primary, 0.35) }
            }
            className={`inline-flex items-center justify-center gap-2 rounded-full font-semibold text-sm sm:text-base px-6 py-3.5 transition-all duration-200 hover:-translate-y-0.5 cursor-pointer whitespace-nowrap shrink-0 ${
              mode === 'schools'
                ? 'text-white'
                : 'bg-white/95 border-2 text-[#1E1B4B] hover:bg-slate-50'
            }`}
          >
            <Building2 className="w-4 h-4" />
            <span>For Schools</span>
            <ArrowRight className="w-4 h-4 stroke-[2.2]" />
          </button>
        </div>
      </div>
    </section>
  );
};
