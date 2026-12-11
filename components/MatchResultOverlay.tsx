'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Pause, RotateCcw, BarChart3, UserPlus, Check } from 'lucide-react';
import { detectPerfTier } from '@/lib/perf-tier';

export type MatchResultType = 'victory' | 'defeat' | 'draw';

export interface MatchResultOverlayProps {
  type: MatchResultType;
  onStartReview?: () => void;
  gameMode?: string;
  currentUserUid?: string | null;
  opponentUid?: string | null;
  opponentName?: string;
  onAddFriend?: (uid: string, name: string) => Promise<void> | void;
}

interface FireworkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  alpha: number;
  decay: number;
  size: number;
}

interface Rocket {
  x: number;
  y: number;
  targetY: number;
  vy: number;
  color: string;
  exploded: boolean;
  trail: { x: number; y: number }[];
}

interface ConfettiPiece {
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
  vx: number;
  vy: number;
  angle: number;
  dAngle: number;
  flip: number;
  dFlip: number;
}

interface LeafParticle {
  x: number;
  y: number;
  size: number;
  color: string;
  stemColor: string;
  speedY: number;
  swayAmplitude: number;
  swaySpeed: number;
  phase: number;
  rotation: number;
  rotationSpeed: number;
  flip: number;
  flipSpeed: number;
  type: 'maple' | 'oval';
}

interface RainParticle {
  x: number;
  y: number;
  length: number;
  speedY: number;
  speedX: number;
  alpha: number;
}

interface PetalParticle {
  x: number;
  y: number;
  size: number;
  color: string;
  speedY: number;
  swaySpeed: number;
  phase: number;
  rotation: number;
  rotationSpeed: number;
  flip: number;
  flipSpeed: number;
}

const OVERLAY_DURATION_MS = 4500;

export function MatchResultOverlay({
  type,
  onStartReview,
  gameMode,
  currentUserUid,
  opponentUid,
  opponentName = 'Đối thủ',
  onAddFriend
}: MatchResultOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState<boolean>(false);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [replayCount, setReplayCount] = useState<number>(0);
  const [friendRequested, setFriendRequested] = useState<boolean>(false);
  const [sendingFriend, setSendingFriend] = useState<boolean>(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => {
      setPrefersReducedMotion(mq.matches);
      if (mq.matches) setIsPlaying(false);
    };
    sync();
    mq.addEventListener?.('change', sync);
    return () => mq.removeEventListener?.('change', sync);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (prefersReducedMotion || !isPlaying) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }

    const perfTier = detectPerfTier();
    const dprCap = perfTier === 'low' ? 1 : perfTier === 'balanced' ? 1.5 : 2;
    const particleScale = perfTier === 'low' ? 0.55 : perfTier === 'balanced' ? 0.8 : 1;

    let animId = 0;
    let animStart: number | null = null;
    let lastTime = performance.now();
    let rocketSpawnAccumMs = 0;

    let width = window.innerWidth;
    let height = window.innerHeight;

    const syncCanvasSize = () => {
      if (!canvas) return;
      width = window.innerWidth;
      height = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, dprCap);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    syncCanvasSize();
    window.addEventListener('resize', syncCanvasSize);

    const VICTORY_COLORS = [
      '#ffd700',
      '#ff4444',
      '#ff9f1c',
      '#2ec4b6',
      '#e71d36',
      '#ffffff',
      '#f72585',
      '#7209b7'
    ];

    const LEAF_COLORS = [
      { fill: '#c25e1a', stem: '#78350f' },
      { fill: '#b45309', stem: '#713f12' },
      { fill: '#9a3412', stem: '#451a03' },
      { fill: '#d97706', stem: '#854d0e' },
      { fill: '#854d0e', stem: '#3f2207' },
      { fill: '#7f1d1d', stem: '#450a0a' }
    ];

    const PETAL_COLORS = [
      '#fbcfe8', '#f472b6', '#fda4af', '#fecdd3', '#ffe4e6'
    ];

    const rockets: Rocket[] = [];
    const fireworks: FireworkParticle[] = [];
    const confettis: ConfettiPiece[] = [];
    const leaves: LeafParticle[] = [];
    const raindrops: RainParticle[] = [];
    const petals: PetalParticle[] = [];

    if (type === 'victory') {
      const confettiCount = Math.max(18, Math.round(45 * particleScale));
      for (let i = 0; i < confettiCount; i++) {
        confettis.push({
          x: Math.random() * width,
          y: Math.random() * height - height * 0.5,
          w: Math.random() * 8 + 6,
          h: Math.random() * 5 + 4,
          color: VICTORY_COLORS[Math.floor(Math.random() * VICTORY_COLORS.length)],
          vx: (Math.random() - 0.5) * 2,
          vy: Math.random() * 2 + 1.5,
          angle: Math.random() * Math.PI * 2,
          dAngle: (Math.random() - 0.5) * 0.08,
          flip: Math.random() * Math.PI * 2,
          dFlip: (Math.random() - 0.5) * 0.1
        });
      }

      const initialRockets = perfTier === 'low' ? 2 : 3;
      for (let i = 0; i < initialRockets; i++) {
        rockets.push({
          x: width * 0.2 + Math.random() * width * 0.6,
          y: height + Math.random() * 40,
          targetY: height * 0.18 + Math.random() * height * 0.35,
          vy: -(Math.random() * 3 + 12),
          color: VICTORY_COLORS[Math.floor(Math.random() * VICTORY_COLORS.length)],
          exploded: false,
          trail: []
        });
      }
    }

    if (type === 'defeat') {
      const leafCount = Math.max(16, Math.round(35 * particleScale));
      for (let i = 0; i < leafCount; i++) {
        const pal = LEAF_COLORS[Math.floor(Math.random() * LEAF_COLORS.length)];
        leaves.push({
          x: Math.random() * width,
          y: Math.random() * height - height,
          size: Math.random() * 12 + 14,
          color: pal.fill,
          stemColor: pal.stem,
          speedY: Math.random() * 1.2 + 0.8,
          swayAmplitude: Math.random() * 30 + 15,
          swaySpeed: Math.random() * 0.02 + 0.015,
          phase: Math.random() * Math.PI * 2,
          rotation: Math.random() * Math.PI * 2,
          rotationSpeed: (Math.random() - 0.5) * 0.02,
          flip: Math.random() * Math.PI * 2,
          flipSpeed: Math.random() * 0.03 + 0.01,
          type: Math.random() > 0.4 ? 'maple' : 'oval'
        });
      }

      const rainCount = Math.max(24, Math.round(55 * particleScale));
      for (let i = 0; i < rainCount; i++) {
        raindrops.push({
          x: Math.random() * width,
          y: Math.random() * height,
          length: Math.random() * 20 + 15,
          speedY: Math.random() * 6 + 9,
          speedX: -1.2,
          alpha: Math.random() * 0.25 + 0.1
        });
      }
    }

    if (type === 'draw') {
      const petalCount = Math.max(18, Math.round(40 * particleScale));
      for (let i = 0; i < petalCount; i++) {
        petals.push({
          x: Math.random() * width,
          y: Math.random() * height - height,
          size: Math.random() * 8 + 10,
          color: PETAL_COLORS[Math.floor(Math.random() * PETAL_COLORS.length)],
          speedY: Math.random() * 1 + 0.7,
          swaySpeed: Math.random() * 0.02 + 0.01,
          phase: Math.random() * Math.PI * 2,
          rotation: Math.random() * Math.PI * 2,
          rotationSpeed: (Math.random() - 0.5) * 0.03,
          flip: Math.random() * Math.PI * 2,
          flipSpeed: Math.random() * 0.03 + 0.01
        });
      }
    }

    const explodeRocket = (rx: number, ry: number, baseColor: string) => {
      const count = Math.max(20, Math.round((Math.random() * 25 + 45) * particleScale));
      const isMultiColor = Math.random() > 0.4;
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.2;
        const speed = Math.random() * 4.5 + 1.5;
        fireworks.push({
          x: rx,
          y: ry,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          color: isMultiColor
            ? VICTORY_COLORS[Math.floor(Math.random() * VICTORY_COLORS.length)]
            : baseColor,
          alpha: 1,
          decay: Math.random() * 0.018 + 0.012,
          size: Math.random() * 2.5 + 1.5
        });
      }
    };

    const drawLeaf = (
      c: CanvasRenderingContext2D,
      x: number,
      y: number,
      size: number,
      color: string,
      stemColor: string,
      rotation: number,
      flip: number,
      leafType: 'maple' | 'oval'
    ) => {
      c.save();
      c.translate(x, y);
      c.rotate(rotation);
      c.scale(Math.cos(flip), 1);

      c.fillStyle = color;
      c.beginPath();

      if (leafType === 'maple') {
        c.moveTo(0, -size);
        c.lineTo(size * 0.35, -size * 0.5);
        c.lineTo(size * 0.8, -size * 0.6);
        c.lineTo(size * 0.5, -size * 0.1);
        c.lineTo(size * 0.9, size * 0.2);
        c.lineTo(size * 0.4, size * 0.35);
        c.lineTo(size * 0.55, size * 0.7);
        c.lineTo(0, size * 0.5);
        c.lineTo(-size * 0.55, size * 0.7);
        c.lineTo(-size * 0.4, size * 0.35);
        c.lineTo(-size * 0.9, size * 0.2);
        c.lineTo(-size * 0.5, -size * 0.1);
        c.lineTo(-size * 0.8, -size * 0.6);
        c.lineTo(-size * 0.35, -size * 0.5);
        c.closePath();
      } else {
        c.moveTo(0, -size);
        c.bezierCurveTo(size * 0.6, -size * 0.4, size * 0.7, size * 0.4, 0, size);
        c.bezierCurveTo(-size * 0.7, size * 0.4, -size * 0.6, -size * 0.4, 0, -size);
      }
      c.fill();

      c.strokeStyle = stemColor;
      c.lineWidth = 1.2;
      c.beginPath();
      c.moveTo(0, -size * 0.8);
      c.lineTo(0, size * 1.1);
      c.stroke();

      c.restore();
    };

    const drawPetal = (
      c: CanvasRenderingContext2D,
      x: number,
      y: number,
      size: number,
      color: string,
      rotation: number,
      flip: number
    ) => {
      c.save();
      c.translate(x, y);
      c.rotate(rotation);
      c.scale(Math.cos(flip), 1);

      c.fillStyle = color;
      c.globalAlpha = 0.85;
      c.beginPath();
      c.moveTo(0, -size);
      c.bezierCurveTo(size * 0.8, -size * 0.3, size * 0.6, size * 0.6, 0, size);
      c.bezierCurveTo(-size * 0.6, size * 0.6, -size * 0.8, -size * 0.3, 0, -size);
      c.fill();
      c.restore();
    };

    const render = (now: number) => {
      if (animStart === null) {
        animStart = now;
        lastTime = now - 16.667;
      }
      const elapsed = Math.max(0, now - animStart);
      const dtMs = Math.max(0, now - lastTime);
      const dtScale = Math.min(2.5, Math.max(0.1, dtMs / 16.667));
      lastTime = now;

      ctx.clearRect(0, 0, width, height);

      if (type === 'victory') {
        rocketSpawnAccumMs += dtMs;
        const spawnIntervalMs = elapsed < 2000 ? 420 : 630;
        if (rocketSpawnAccumMs >= spawnIntervalMs) {
          rocketSpawnAccumMs %= spawnIntervalMs;
          rockets.push({
            x: width * 0.15 + Math.random() * width * 0.7,
            y: height + 10,
            targetY: height * 0.12 + Math.random() * height * 0.4,
            vy: -(Math.random() * 3 + 12),
            color: VICTORY_COLORS[Math.floor(Math.random() * VICTORY_COLORS.length)],
            exploded: false,
            trail: []
          });
        }

        for (let i = rockets.length - 1; i >= 0; i--) {
          const r = rockets[i];
          r.trail.push({ x: r.x, y: r.y });
          if (r.trail.length > 5) r.trail.shift();

          r.y += r.vy * dtScale;
          r.vy += 0.08 * dtScale;

          ctx.strokeStyle = r.color;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          for (let j = 0; j < r.trail.length; j++) {
            const p = r.trail[j];
            if (j === 0) ctx.moveTo(p.x, p.y);
            else ctx.lineTo(p.x, p.y);
          }
          ctx.stroke();

          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(r.x, r.y, 2.5, 0, Math.PI * 2);
          ctx.fill();

          if (r.y <= r.targetY || r.vy >= -1) {
            explodeRocket(r.x, r.y, r.color);
            rockets.splice(i, 1);
          }
        }

        const drag = Math.pow(0.98, dtScale);
        for (let i = fireworks.length - 1; i >= 0; i--) {
          const p = fireworks[i];
          p.x += p.vx * dtScale;
          p.y += p.vy * dtScale;
          p.vy += 0.06 * dtScale;
          p.vx *= drag;
          p.vy *= drag;
          p.alpha -= p.decay * dtScale;

          if (p.alpha <= 0) {
            fireworks.splice(i, 1);
            continue;
          }

          ctx.globalAlpha = Math.max(0, p.alpha);
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;

        for (let i = 0; i < confettis.length; i++) {
          const c = confettis[i];
          c.x += c.vx * dtScale;
          c.y += c.vy * dtScale;
          c.angle += c.dAngle * dtScale;
          c.flip += c.dFlip * dtScale;

          if (c.y > height + 20) {
            c.y = -20;
            c.x = Math.random() * width;
          }

          ctx.save();
          ctx.translate(c.x, c.y);
          ctx.rotate(c.angle);
          ctx.scale(Math.cos(c.flip), 1);
          ctx.fillStyle = c.color;
          ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
          ctx.restore();
        }
      }

      if (type === 'defeat') {
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.2)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let i = 0; i < raindrops.length; i++) {
          const r = raindrops[i];
          ctx.moveTo(r.x, r.y);
          ctx.lineTo(r.x + r.speedX * 2, r.y + r.length);

          r.x += r.speedX * dtScale;
          r.y += r.speedY * dtScale;

          if (r.y > height + r.length) {
            r.y = -r.length;
            r.x = Math.random() * width + 50;
          }
        }
        ctx.stroke();

        for (let i = 0; i < leaves.length; i++) {
          const l = leaves[i];
          l.phase += l.swaySpeed * dtScale;
          l.y += l.speedY * dtScale;
          l.x += (Math.sin(l.phase) * 1.6 - 0.4) * dtScale;
          l.rotation += l.rotationSpeed * dtScale;
          l.flip += l.flipSpeed * dtScale;

          if (l.y > height + l.size * 2) {
            l.y = -l.size * 2;
            l.x = Math.random() * width;
          }

          drawLeaf(
            ctx,
            l.x,
            l.y,
            l.size,
            l.color,
            l.stemColor,
            l.rotation,
            l.flip,
            l.type
          );
        }
      }

      if (type === 'draw') {
        for (let i = 0; i < petals.length; i++) {
          const p = petals[i];
          p.phase += p.swaySpeed * dtScale;
          p.y += p.speedY * dtScale;
          p.x += Math.sin(p.phase) * 1.2 * dtScale;
          p.rotation += p.rotationSpeed * dtScale;
          p.flip += p.flipSpeed * dtScale;

          if (p.y > height + p.size * 2) {
            p.y = -p.size * 2;
            p.x = Math.random() * width;
          }

          drawPetal(ctx, p.x, p.y, p.size, p.color, p.rotation, p.flip);
        }
      }

      if (elapsed >= OVERLAY_DURATION_MS) {
        ctx.clearRect(0, 0, width, height);
        setIsPlaying(false);
        return;
      }

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', syncCanvasSize);
    };
  }, [type, prefersReducedMotion, isPlaying, replayCount]);

  const canShowAddFriend = Boolean(
    gameMode === 'online' &&
      opponentUid &&
      opponentUid !== currentUserUid &&
      onAddFriend
  );

  const handleAddFriendClick = async () => {
    if (!opponentUid || !onAddFriend || friendRequested || sendingFriend) return;
    setSendingFriend(true);
    try {
      await onAddFriend(opponentUid, opponentName);
      setFriendRequested(true);
    } catch {
      // Allow retry if request failed
    } finally {
      setSendingFriend(false);
    }
  };

  return (
    <>
      <div className="fixed inset-0 pointer-events-none z-40 overflow-hidden" aria-hidden="true">
        {type === 'victory' && (
          <div className="absolute inset-0 bg-radial from-amber-500/10 via-transparent to-transparent" />
        )}
        {type === 'defeat' && (
          <div className="absolute inset-0 bg-gradient-to-b from-slate-950/30 via-slate-900/20 to-amber-950/20" />
        )}
        {type === 'draw' && (
          <div className="absolute inset-0 bg-radial from-rose-500/10 via-transparent to-transparent" />
        )}
        <canvas ref={canvasRef} className="absolute inset-0 w-full h-full pointer-events-none" />
      </div>

      {(canShowAddFriend || onStartReview || !prefersReducedMotion) && (
        <div className="fixed bottom-4 right-4 z-[60] pointer-events-auto flex items-center gap-2">
          {canShowAddFriend && (
            <button
              type="button"
              disabled={friendRequested || sendingFriend}
              onClick={() => void handleAddFriendClick()}
              className={`inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-lg text-[13px] font-semibold shadow-[var(--shadow-surface)] ui-ease transition-[color,background-color,border-color,opacity] duration-150 ease-[var(--ease-out-smooth)] ${
                friendRequested
                  ? 'bg-[var(--bg-surface-subtle)] border border-[var(--border-strong)] text-[var(--text-success)] cursor-default'
                  : 'bg-[var(--bg-surface)] border border-[var(--border-strong)] text-[var(--text-accent)] hover:bg-[var(--bg-surface-active)] disabled:opacity-60'
              }`}
            >
              {friendRequested ? (
                <>
                  <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Đã gửi lời mời</span>
                </>
              ) : (
                <>
                  <UserPlus className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{sendingFriend ? 'Đang gửi…' : 'Kết bạn'}</span>
                </>
              )}
            </button>
          )}
          {onStartReview && (
            <button
              type="button"
              onClick={() => {
                setIsPlaying(false);
                onStartReview();
              }}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--text-inverse)] text-[13px] font-bold shadow-[var(--shadow-surface)] ui-ease transition-[color,background-color,transform] duration-150 ease-[var(--ease-out-smooth)]"
            >
              <BarChart3 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Phân tích ván đấu</span>
            </button>
          )}
          {!prefersReducedMotion && (
            <button
              type="button"
              onClick={() => {
                if (isPlaying) {
                  setIsPlaying(false);
                } else {
                  setReplayCount((c) => c + 1);
                  setIsPlaying(true);
                }
              }}
              aria-label={isPlaying ? 'Tạm dừng hiệu ứng kết quả' : 'Phát lại hiệu ứng kết quả'}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-interactive)] text-[var(--text-primary)] text-[13px] font-semibold shadow-[var(--shadow-surface)] hover:bg-[var(--bg-surface-active)] ui-ease transition-[color,background-color,border-color,transform] duration-150 ease-[var(--ease-out-smooth)]"
            >
              {isPlaying ? (
                <>
                  <Pause className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Dừng hiệu ứng</span>
                </>
              ) : (
                <>
                  <RotateCcw className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Phát lại hiệu ứng</span>
                </>
              )}
            </button>
          )}
        </div>
      )}
    </>
  );
}
