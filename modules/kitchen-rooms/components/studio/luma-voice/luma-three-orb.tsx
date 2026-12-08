"use client";

import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";

export type LumaOrbState = "idle" | "listening" | "thinking" | "speaking" | "error";

interface LumaThreeOrbProps {
  state: LumaOrbState;
  size?: number;
  onClick?: () => void;
  title?: string;
}

const VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uDisplacement;
  uniform float uSpeed;
  uniform float uSwirl;

  varying vec3 vNormal;
  varying vec3 vViewPosition;
  varying vec3 vWorldPos;
  varying float vNoise;

  // Compact 3D gradient / simplex-like noise
  vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec4 permute(vec4 x) { return mod289(((x * 34.0) + 1.0) * x); }
  vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }

  float snoise(vec3 v) {
    const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
    const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
    vec3 i  = floor(v + dot(v, C.yyy));
    vec3 x0 = v - i + dot(i, C.xxx);
    vec3 g = step(x0.yzx, x0.xyz);
    vec3 l = 1.0 - g;
    vec3 i1 = min(g.xyz, l.zxy);
    vec3 i2 = max(g.xyz, l.zxy);
    vec3 x1 = x0 - i1 + C.xxx;
    vec3 x2 = x0 - i2 + C.yyy;
    vec3 x3 = x0 - D.yyy;
    i = mod289(i);
    vec4 p = permute(permute(permute(
      i.z + vec4(0.0, i1.z, i2.z, 1.0))
      + i.y + vec4(0.0, i1.y, i2.y, 1.0))
      + i.x + vec4(0.0, i1.x, i2.x, 1.0));
    float n_ = 0.142857142857;
    vec3 ns = n_ * D.wyz - D.xzx;
    vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
    vec4 x_ = floor(j * ns.z);
    vec4 y_ = floor(j - 7.0 * x_);
    vec4 x = x_ * ns.x + ns.yyyy;
    vec4 y = y_ * ns.x + ns.yyyy;
    vec4 h = 1.0 - abs(x) - abs(y);
    vec4 b0 = vec4(x.xy, y.xy);
    vec4 b1 = vec4(x.zw, y.zw);
    vec4 s0 = floor(b0) * 2.0 + 1.0;
    vec4 s1 = floor(b1) * 2.0 + 1.0;
    vec4 sh = -step(h, vec4(0.0));
    vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
    vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
    vec3 p0 = vec3(a0.xy, h.x);
    vec3 p1 = vec3(a0.zw, h.y);
    vec3 p2 = vec3(a1.xy, h.z);
    vec3 p3 = vec3(a1.zw, h.w);
    vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
    p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
    vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
    m = m * m;
    return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
  }

  void main() {
    float t = uTime * uSpeed;
    // Swirl coordinates subtly during thinking / speaking
    float angle = position.y * uSwirl + t * 0.45;
    float s = sin(angle * 0.35);
    float c = cos(angle * 0.35);
    vec3 rotatedPos = vec3(
      position.x * c - position.z * s,
      position.y,
      position.x * s + position.z * c
    );

    float n1 = snoise(rotatedPos * 1.45 + vec3(t * 0.55, t * 0.35, -t * 0.4));
    float n2 = snoise(rotatedPos * 2.7 - vec3(t * 0.3, -t * 0.5, t * 0.45)) * 0.45;
    float combined = n1 + n2;

    float breathe = sin(uTime * 1.5) * 0.015;
    vec3 displaced = position + normal * (combined * uDisplacement + breathe);

    vNoise = combined;
    vec4 mvPosition = modelViewMatrix * vec4(displaced, 1.0);
    vViewPosition = -mvPosition.xyz;
    vWorldPos = displaced;
    vNormal = normalize(normalMatrix * (normal + displaced * 0.14));

    gl_Position = projectionMatrix * mvPosition;
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uIntensity;
  uniform vec3 uColorCore;
  uniform vec3 uColorMid;
  uniform vec3 uColorRim;
  uniform vec3 uColorViolet;

  varying vec3 vNormal;
  varying vec3 vViewPosition;
  varying vec3 vWorldPos;
  varying float vNoise;

  void main() {
    vec3 normal = normalize(vNormal);
    vec3 viewDir = normalize(vViewPosition);

    // Fresnel edge luminescence
    float fresnel = pow(1.0 - max(dot(normal, viewDir), 0.0), 2.35);

    // Organic internal color wave blending sapphire, cyan, and violet
    float wave = 0.5 + 0.5 * sin(vWorldPos.y * 2.4 + vNoise * 2.2 + uTime * 1.1);
    float violetWave = 0.5 + 0.5 * cos(vWorldPos.x * 2.1 - vWorldPos.z * 1.6 + uTime * 0.85);

    vec3 baseColor = mix(uColorCore, uColorMid, wave);
    baseColor = mix(baseColor, uColorViolet, violetWave * 0.38);

    // Top-left studio glass key light & bottom-right soft fill
    vec3 keyLightDir = normalize(vec3(-0.55, 0.78, 0.65));
    vec3 fillLightDir = normalize(vec3(0.65, -0.5, 0.45));

    float keyDiff = max(dot(normal, keyLightDir), 0.0);
    float fillDiff = max(dot(normal, fillLightDir), 0.0);

    vec3 halfVec = normalize(keyLightDir + viewDir);
    float spec = pow(max(dot(normal, halfVec), 0.0), 42.0);

    vec3 lit = baseColor * (0.58 + 0.52 * keyDiff + 0.22 * fillDiff);

    // Add luminous cyan/sky Fresnel aura + glossy highlight
    lit += uColorRim * fresnel * (0.85 * uIntensity);
    lit += vec3(0.95, 0.98, 1.0) * spec * 0.55;

    // Subtle internal glowing veins from noise peaks
    float vein = smoothstep(0.28, 0.95, vNoise);
    lit += mix(uColorRim, uColorViolet, 0.35) * vein * 0.22 * uIntensity;

    // Gentle edge transparency for glassmorphism fusion
    float alpha = mix(0.94, 1.0, fresnel * 0.6 + keyDiff * 0.4);
    gl_FragColor = vec4(lit, alpha);
  }
`;

const STATE_TARGETS: Record<
  LumaOrbState,
  {
    displacement: number;
    speed: number;
    swirl: number;
    intensity: number;
    particleSpeed: number;
    scale: number;
    core: string;
    mid: string;
    rim: string;
    violet: string;
  }
> = {
  idle: {
    displacement: 0.042,
    speed: 0.65,
    swirl: 0.4,
    intensity: 0.9,
    particleSpeed: 0.16,
    scale: 0.96,
    core: "#0a428a",
    mid: "#2563eb",
    rim: "#38bdf8",
    violet: "#818cf8",
  },
  listening: {
    displacement: 0.088,
    speed: 1.35,
    swirl: 0.95,
    intensity: 1.18,
    particleSpeed: 0.38,
    scale: 1.02,
    core: "#003f7d",
    mid: "#0ea5e9",
    rim: "#22d3ee",
    violet: "#6366f1",
  },
  thinking: {
    displacement: 0.072,
    speed: 1.85,
    swirl: 2.3,
    intensity: 1.25,
    particleSpeed: 0.58,
    scale: 1.0,
    core: "#1e3a8a",
    mid: "#4f46e5",
    rim: "#38bdf8",
    violet: "#a78bfa",
  },
  speaking: {
    displacement: 0.135,
    speed: 2.25,
    swirl: 1.35,
    intensity: 1.38,
    particleSpeed: 0.52,
    scale: 1.06,
    core: "#0369a1",
    mid: "#3b82f6",
    rim: "#67e8f9",
    violet: "#8b5cf6",
  },
  error: {
    displacement: 0.025,
    speed: 0.4,
    swirl: 0.2,
    intensity: 0.72,
    particleSpeed: 0.08,
    scale: 0.93,
    core: "#475569",
    mid: "#64748b",
    rim: "#f59e0b",
    violet: "#fb7185",
  },
};

function createSoftParticleTexture(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = 32;
  canvas.height = 32;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const grad = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.35, "rgba(186,230,253,0.7)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 32, 32);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export function LumaThreeOrb({
  state,
  size = 172,
  onClick,
  title,
}: LumaThreeOrbProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef<LumaOrbState>(state);
  const [webglUnavailable, setWebglUnavailable] = useState(false);

  stateRef.current = state;

  useEffect(() => {
    const container = containerRef.current;
    if (!container || typeof window === "undefined") return;

    const prefersReducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        powerPreference: "high-performance",
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr);
    renderer.setSize(size, size);
    renderer.setClearColor(0x000000, 0);

    container.innerHTML = "";
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.style.display = "block";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
    camera.position.z = 4.35;

    // ── Core Organic Shader Orb ───────────────────────────────────────────
    const initTarget = STATE_TARGETS[stateRef.current];
    const uniforms = {
      uTime: { value: 0 },
      uDisplacement: { value: initTarget.displacement },
      uSpeed: { value: initTarget.speed },
      uSwirl: { value: initTarget.swirl },
      uIntensity: { value: initTarget.intensity },
      uColorCore: { value: new THREE.Color(initTarget.core) },
      uColorMid: { value: new THREE.Color(initTarget.mid) },
      uColorRim: { value: new THREE.Color(initTarget.rim) },
      uColorViolet: { value: new THREE.Color(initTarget.violet) },
    };

    const orbGeo = new THREE.IcosahedronGeometry(1, 44);
    const orbMat = new THREE.ShaderMaterial({
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      uniforms,
      transparent: true,
    });
    const orbMesh = new THREE.Mesh(orbGeo, orbMat);
    scene.add(orbMesh);

    // ── Subtle Ambient Orbiting Micro-Particles ───────────────────────────
    const particleCount = 46;
    const positions = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i++) {
      const phi = Math.acos(1 - (2 * (i + 0.5)) / particleCount);
      const theta = Math.PI * (1 + Math.sqrt(5)) * i;
      const radius = 1.24 + (i % 5) * 0.055;
      positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = radius * Math.cos(phi);
      positions[i * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta);
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const pTex = createSoftParticleTexture();
    const pMat = new THREE.PointsMaterial({
      size: 0.085,
      map: pTex ?? undefined,
      color: new THREE.Color("#7dd3fc"),
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const particles = new THREE.Points(pGeo, pMat);
    scene.add(particles);

    // Reusable target colors to avoid GC in animation frame
    const tgtCore = new THREE.Color();
    const tgtMid = new THREE.Color();
    const tgtRim = new THREE.Color();
    const tgtViolet = new THREE.Color();

    let animId = 0;
    let lastTime = performance.now();
    let elapsed = 0;
    let currentScale = initTarget.scale;
    let currentParticleSpeed = initTarget.particleSpeed;

    const animate = (now: number) => {
      animId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const curState = stateRef.current;
      const target = STATE_TARGETS[curState];
      const lerpAmt = prefersReducedMotion ? 0.25 : 1 - Math.exp(-5.5 * dt);

      if (!prefersReducedMotion) {
        elapsed += dt;
      }

      // Speech / listening harmonic envelope modulation
      const voicePulse =
        curState === "speaking"
          ? 0.03 * Math.sin(elapsed * 9.5) + 0.018 * Math.sin(elapsed * 16.2)
          : curState === "listening"
          ? 0.014 * Math.sin(elapsed * 4.2)
          : 0;

      uniforms.uTime.value = elapsed;
      uniforms.uDisplacement.value = THREE.MathUtils.lerp(
        uniforms.uDisplacement.value,
        target.displacement + voicePulse,
        lerpAmt
      );
      uniforms.uSpeed.value = THREE.MathUtils.lerp(uniforms.uSpeed.value, target.speed, lerpAmt);
      uniforms.uSwirl.value = THREE.MathUtils.lerp(uniforms.uSwirl.value, target.swirl, lerpAmt);
      uniforms.uIntensity.value = THREE.MathUtils.lerp(
        uniforms.uIntensity.value,
        target.intensity + voicePulse * 1.8,
        lerpAmt
      );

      tgtCore.set(target.core);
      tgtMid.set(target.mid);
      tgtRim.set(target.rim);
      tgtViolet.set(target.violet);

      uniforms.uColorCore.value.lerp(tgtCore, lerpAmt);
      uniforms.uColorMid.value.lerp(tgtMid, lerpAmt);
      uniforms.uColorRim.value.lerp(tgtRim, lerpAmt);
      uniforms.uColorViolet.value.lerp(tgtViolet, lerpAmt);

      currentScale = THREE.MathUtils.lerp(currentScale, target.scale + voicePulse * 0.7, lerpAmt);
      orbMesh.scale.setScalar(currentScale);

      if (!prefersReducedMotion) {
        orbMesh.rotation.y += dt * (curState === "thinking" ? 0.55 : 0.16);
        currentParticleSpeed = THREE.MathUtils.lerp(currentParticleSpeed, target.particleSpeed, lerpAmt);
        particles.rotation.y -= dt * currentParticleSpeed;
        particles.rotation.x = Math.sin(elapsed * 0.35) * 0.18;
      }

      pMat.color.copy(uniforms.uColorRim.value);
      pMat.opacity = curState === "error" ? 0.28 : curState === "idle" ? 0.45 : 0.72;

      renderer.render(scene, camera);
    };

    animId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(animId);
      orbGeo.dispose();
      orbMat.dispose();
      pGeo.dispose();
      pMat.dispose();
      pTex?.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [size]);

  const auraClass =
    state === "speaking"
      ? "from-cyan-400/35 via-blue-500/30 to-violet-500/35 scale-110"
      : state === "listening"
      ? "from-sky-400/30 via-blue-500/25 to-indigo-500/25 scale-105"
      : state === "thinking"
      ? "from-indigo-400/30 via-violet-500/25 to-cyan-400/25 scale-105"
      : state === "error"
      ? "from-amber-400/20 via-rose-400/15 to-slate-400/15 scale-95"
      : "from-sky-400/20 via-blue-400/15 to-indigo-400/20 scale-100";

  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      aria-label={title || "RS Remodeling AI"}
      className="relative flex items-center justify-center rounded-full cursor-pointer group focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60"
      style={{ width: size, height: size }}
    >
      {/* Soft ambient glass aura behind the 3D sphere */}
      <span
        className={`pointer-events-none absolute -inset-4 rounded-full bg-gradient-to-tr blur-2xl transition-all duration-700 ${auraClass}`}
      />

      {/* Subtle expanding energy wave when listening or speaking */}
      {(state === "listening" || state === "speaking") && (
        <span
          className={`pointer-events-none absolute inset-1 rounded-full border transition-colors duration-500 luma-ring-pulse ${
            state === "speaking" ? "border-cyan-400/45" : "border-blue-400/35"
          }`}
        />
      )}

      {webglUnavailable ? (
        /* Graceful fallback sphere if WebGL is unavailable */
        <span
          className="w-full h-full rounded-full relative overflow-hidden flex items-center justify-center shadow-[inset_0_-16px_30px_rgba(0,35,90,0.35),0_14px_40px_rgba(37,99,235,0.3)] bg-gradient-to-br from-sky-300 via-blue-600 to-indigo-800 transition-transform duration-300 group-hover:scale-[1.02]"
        >
          <span className="absolute top-3 left-6 w-2/3 h-1/3 bg-white/35 rounded-full blur-md -rotate-12" />
        </span>
      ) : (
        <div
          ref={containerRef}
          className="relative z-10 w-full h-full transition-transform duration-300 group-hover:scale-[1.02] group-active:scale-[0.98]"
        />
      )}
    </button>
  );
}

/** Compact jewel orb used inside headers and the catalog banner */
export function LumaMiniOrb({
  active = true,
  speaking = false,
}: {
  active?: boolean;
  speaking?: boolean;
}) {
  return (
    <span
      className={`relative inline-flex items-center justify-center w-8 h-8 rounded-full shrink-0 overflow-hidden shadow-[inset_0_-4px_10px_rgba(0,35,90,0.35),0_4px_14px_rgba(59,130,246,0.35)] transition-transform duration-300 ${
        speaking
          ? "scale-105 bg-gradient-to-br from-cyan-300 via-blue-500 to-violet-600"
          : active
          ? "bg-gradient-to-br from-sky-300 via-blue-600 to-indigo-700"
          : "bg-gradient-to-br from-slate-300 to-slate-500"
      }`}
    >
      <span className="absolute top-1 left-1.5 w-4 h-2 bg-white/50 rounded-full blur-[1px] -rotate-12" />
    </span>
  );
}

