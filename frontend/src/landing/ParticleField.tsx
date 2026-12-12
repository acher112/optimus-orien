import React, { useEffect, useRef } from 'react';

interface ParticleFieldProps {
  primaryColor?: string;
  secondaryColor?: string;
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = (hex || '').trim().replace('#', '');
  let r = 124;
  let g = 58;
  let b = 237;
  if (/^[0-9a-fA-F]{6}$/.test(clean)) {
    r = parseInt(clean.slice(0, 2), 16);
    g = parseInt(clean.slice(2, 4), 16);
    b = parseInt(clean.slice(4, 6), 16);
  } else if (/^[0-9a-fA-F]{3}$/.test(clean)) {
    r = parseInt(clean[0] + clean[0], 16);
    g = parseInt(clean[1] + clean[1], 16);
    b = parseInt(clean[2] + clean[2], 16);
  }
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export default function ParticleField({
  primaryColor = '#7C3AED',
  secondaryColor = '#0EA5E9',
}: ParticleFieldProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const colorsRef = useRef({ primary: primaryColor, secondary: secondaryColor });

  useEffect(() => {
    colorsRef.current = { primary: primaryColor, secondary: secondaryColor };
  }, [primaryColor, secondaryColor]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const host = canvas?.parentElement;
    if (!canvas || !host) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const pointer = { x: -9999, y: -9999, on: false, down: false, vx: 0, vy: 0, held: 0 };
    const trail: { x: number; y: number; life: number }[] = [];
    const rings: { x: number; y: number; age: number }[] = [];
    let w = 0;
    let h = 0;
    let cx = 0;
    let cy = 0;
    let raf = 0;
    let visible = true;

    interface Particle {
      a: number;
      r: number;
      s: number;
      sp: number;
      colorIdx: number;
      al: number;
      x: number;
      y: number;
      vx: number;
      vy: number;
    }
    let ps: Particle[] = [];

    const build = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = host.clientWidth;
      h = host.clientHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const inner = host.querySelector<HTMLElement>('.ito-hero-inner');
      cx = w / 2;
      cy = inner ? inner.offsetTop + inner.offsetHeight / 2 : h / 2;
      const total = w < 768 ? 300 : 720;
      const golden = Math.PI * (3 - Math.sqrt(5));
      const maxR = Math.min(w, h) * 0.48;
      const minR = Math.min(w, h) * 0.09;
      ps = Array.from({ length: total }, (_, i) => {
        const rnd = (k: number) => {
          const v = Math.sin(i * k) * 43758.5453;
          return v - Math.floor(v);
        };
        const t = (i + 0.5) / total;
        const r = (minR + Math.sqrt(t) * maxR) * (0.86 + rnd(12.9898) * 0.28);
        const a = i * golden + (rnd(78.233) - 0.5) * 0.45;
        return {
          a,
          r,
          s: 1 + rnd(39.425) * 2,
          sp: (0.00022 + (1 - t) * 0.00042) * (reduce ? 0 : 1),
          colorIdx: i % 4,
          al: Math.max(0.32, 1 - r / (maxR * 1.32)) * (0.5 + rnd(12.9898) * 0.4),
          x: cx + Math.cos(a) * r,
          y: cy + Math.sin(a) * r,
          vx: 0,
          vy: 0,
        };
      });
    };

    const drawEffects = () => {
      const { primary, secondary } = colorsRef.current;
      pointer.vx *= 0.88;
      pointer.vy *= 0.88;
      if (pointer.down) pointer.held += 1;

      for (let i = trail.length - 1; i >= 0; i--) {
        trail[i].life -= 0.022;
        if (trail[i].life <= 0) trail.splice(i, 1);
      }
      for (let i = rings.length - 1; i >= 0; i--) {
        rings[i].age += 1;
        if (rings[i].age > 46) rings.splice(i, 1);
      }

      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      if (trail.length > 1) {
        for (let i = 1; i < trail.length; i++) {
          const a = trail[i - 1];
          const b = trail[i];
          const k = Math.min(a.life, b.life);
          ctx.globalAlpha = k * 0.35;
          ctx.strokeStyle = secondary;
          ctx.lineWidth = 24 * k;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
          ctx.globalAlpha = k * 0.85;
          ctx.strokeStyle = primary;
          ctx.lineWidth = 6 * k;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      }
      for (const r of rings) {
        const k = 1 - r.age / 46;
        ctx.globalAlpha = k * 0.7;
        ctx.strokeStyle = primary;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.age * 9, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = k * 0.35;
        ctx.strokeStyle = secondary;
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.age * 9 * 0.82, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (pointer.on && pointer.down) {
        const pulse = 1 + Math.sin(pointer.held * 0.25) * 0.12;
        const g = ctx.createRadialGradient(pointer.x, pointer.y, 0, pointer.x, pointer.y, 70 * pulse);
        g.addColorStop(0, hexToRgba(primary, 0.38));
        g.addColorStop(1, hexToRgba(secondary, 0));
        ctx.globalAlpha = 1;
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(pointer.x, pointer.y, 70 * pulse, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const draw = () => {
      const { primary, secondary } = colorsRef.current;
      const palette = [primary, secondary, hexToRgba(primary, 0.78), hexToRgba(secondary, 0.82)];
      ctx.clearRect(0, 0, w, h);
      for (const p of ps) {
        p.a += p.sp * 16;
        const tx = cx + Math.cos(p.a) * p.r;
        const ty = cy + Math.sin(p.a) * p.r;
        let fx = (tx - p.x) * 0.04;
        let fy = (ty - p.y) * 0.04;
        let near = 0;
        if (pointer.on) {
          const dx = p.x - pointer.x;
          const dy = p.y - pointer.y;
          const d2 = dx * dx + dy * dy;
          if (pointer.down) {
            if (d2 < 52900) {
              const d = Math.sqrt(d2) || 1;
              const k = 1 - d / 230;
              near = k;
              const ramp = Math.min(1, pointer.held / 14);
              fx += (-dx / d) * k * 1.5 * ramp + (-dy / d) * k * 1.9 * ramp;
              fy += (-dy / d) * k * 1.5 * ramp + (dx / d) * k * 1.9 * ramp;
              fx += pointer.vx * k * 0.22;
              fy += pointer.vy * k * 0.22;
            }
          } else if (d2 < 19600) {
            const d = Math.sqrt(d2) || 1;
            const f = (1 - d / 140) * 2.2;
            near = (1 - d / 140) * 0.5;
            fx += (dx / d) * f;
            fy += (dy / d) * f;
          }
        }
        for (let i = 0; i < trail.length; i += 2) {
          const t = trail[i];
          const dx = p.x - t.x;
          const dy = p.y - t.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < 4900) {
            const d = Math.sqrt(d2) || 1;
            const k = (1 - d / 70) * t.life;
            fx += (dx / d) * k * 0.55;
            fy += (dy / d) * k * 0.55;
            if (k > near) near = k;
          }
        }
        for (const r of rings) {
          const dx = p.x - r.x;
          const dy = p.y - r.y;
          const d = Math.sqrt(dx * dx + dy * dy) || 1;
          const rad = r.age * 9;
          const gap = Math.abs(d - rad);
          if (gap < 40) {
            const k = (1 - gap / 40) * Math.max(0, 1 - r.age / 46) * 3.2;
            fx += (dx / d) * k;
            fy += (dy / d) * k;
            if (k > near * 3) near = Math.min(1, k / 3);
          }
        }
        p.vx = (p.vx + fx) * 0.86;
        p.vy = (p.vy + fy) * 0.86;
        p.x += p.vx;
        p.y += p.vy;
        ctx.globalAlpha = Math.min(1, p.al + near * 0.5);
        ctx.fillStyle = palette[p.colorIdx];
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.s * (1 + near * 0.9), 0, Math.PI * 2);
        ctx.fill();
      }
      drawEffects();
      ctx.globalAlpha = 1;
    };

    const burst = (x: number, y: number) => {
      rings.push({ x, y, age: 0 });
      for (const p of ps) {
        const dx = p.x - x;
        const dy = p.y - y;
        const d2 = dx * dx + dy * dy;
        if (d2 < 62500) {
          const d = Math.sqrt(d2) || 1;
          const f = (1 - d / 250) * 16;
          p.vx += (dx / d) * f;
          p.vy += (dy / d) * f;
        }
      }
    };

    const loop = () => {
      if (visible) draw();
      raf = requestAnimationFrame(loop);
    };

    build();
    if (reduce) draw();
    else raf = requestAnimationFrame(loop);

    const toLocal = (e: PointerEvent) => {
      const rect = host.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    };
    const onMove = (e: PointerEvent) => {
      const { x, y } = toLocal(e);
      if (pointer.on) {
        pointer.vx = pointer.vx * 0.5 + (x - pointer.x) * 0.5;
        pointer.vy = pointer.vy * 0.5 + (y - pointer.y) * 0.5;
      }
      pointer.x = x;
      pointer.y = y;
      pointer.on = true;
      if (pointer.down) {
        const last = trail[trail.length - 1];
        if (!last || Math.hypot(x - last.x, y - last.y) > 6) trail.push({ x, y, life: 1 });
        if (trail.length > 70) trail.shift();
      }
    };
    const onDown = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if ((e.target as HTMLElement).closest('button, a, input, textarea, select')) return;
      const { x, y } = toLocal(e);
      pointer.x = x;
      pointer.y = y;
      pointer.on = true;
      pointer.down = true;
      pointer.held = 0;
      pointer.vx = 0;
      pointer.vy = 0;
      trail.push({ x, y, life: 1 });
      host.classList.add('is-down');
      burst(x, y);
      if (reduce) draw();
    };
    const onUp = (e: PointerEvent) => {
      if (!pointer.down) return;
      pointer.down = false;
      host.classList.remove('is-down');
      const { x, y } = toLocal(e);
      rings.push({ x, y, age: 14 });
      if (e.pointerType !== 'mouse') pointer.on = false;
    };
    const onLeave = (e: PointerEvent) => {
      if (!pointer.down) pointer.on = false;
      else if (e.pointerType !== 'mouse') pointer.on = false;
    };
    const onWindowMove = (e: PointerEvent) => {
      if (pointer.down && !host.contains(e.target as Node)) onMove(e);
    };
    const onResize = () => {
      build();
      if (reduce) draw();
    };
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
    });
    io.observe(host);

    host.addEventListener('pointermove', onMove);
    host.addEventListener('pointerleave', onLeave);
    host.addEventListener('pointerdown', onDown);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    window.addEventListener('pointermove', onWindowMove);
    window.addEventListener('resize', onResize);
    const ro = new ResizeObserver(onResize);
    const innerEl = host.querySelector('.ito-hero-inner');
    if (innerEl) ro.observe(innerEl);
    return () => {
      ro.disconnect();
      cancelAnimationFrame(raf);
      io.disconnect();
      host.removeEventListener('pointermove', onMove);
      host.removeEventListener('pointerleave', onLeave);
      host.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      window.removeEventListener('pointermove', onWindowMove);
      host.classList.remove('is-down');
      window.removeEventListener('resize', onResize);
    };
  }, []);

  return <canvas ref={canvasRef} className="ito-canvas" aria-hidden="true" />;
}
