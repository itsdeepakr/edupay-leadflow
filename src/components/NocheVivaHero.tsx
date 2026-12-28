"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

const SOURCES = {
  day: "https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20261125_123040_f513c6f7-07d8-410f-a6de-4545268d7e1f.png",
  night:
    "https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20261125_123132_feb5ca9b-fc48-4930-80a0-a8f2fb824330.png",
  facade:
    "https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20261125_063353_1267b8e6-3e85-4dde-b424-1647f0a4de2e.png",
  band: "https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20261125_063406_591aa9e3-ad36-4e74-9aa7-01de368920f9.png",
};

const WIDTH_BUCKETS = [1280, 1600, 1920, 2496];

function pickProxyUrl(sourceUrl: string, cssWidth: number, isStreet = false): string {
  const dpr = typeof window !== "undefined" ? Math.min(window.devicePixelRatio || 1, 2) : 1;
  const target = cssWidth * dpr;
  let w = WIDTH_BUCKETS.find((b) => b >= target) ?? 2496;
  if (isStreet && w > 2048) w = 2048;
  return `https://images.higgs.ai/?default=1&output=webp&url=${encodeURIComponent(
    sourceUrl
  )}&q=85&w=${w}`;
}

// 8 street pieces (A..H) fractions of image width
const PIECES: Array<{ id: string; u0: number; u1: number; order: number; isOuterLeft?: boolean; isOuterRight?: boolean }> = [
  { id: "A", u0: 0, u1: 0.2045, order: 7, isOuterLeft: true },
  { id: "B", u0: 0.2045, u1: 0.325, order: 5 },
  { id: "C", u0: 0.325, u1: 0.35, order: 3 },
  { id: "D", u0: 0.35, u1: 0.372, order: 1 },
  { id: "E", u0: 0.372, u1: 0.628, order: 0 },
  { id: "F", u0: 0.628, u1: 0.76, order: 2 },
  { id: "G", u0: 0.76, u1: 0.805, order: 4 },
  { id: "H", u0: 0.805, u1: 1, order: 6, isOuterRight: true },
];

// 30 fps lookup tables measured from the reference reel
const FACADE_S = [
  0, 0, 1, 2, 3, 6, 10, 15, 22, 30, 40, 51, 64, 79, 95, 112, 129, 148, 166.5, 185,
  203.5, 222, 240.5, 259, 277.5, 296, 314.5, 333, 351.5,
].map((v) => v / 664);

const PIECE_P = [
  0, 0.005, 0.012, 0.019, 0.021, 0.03, 0.043, 0.061, 0.082, 0.109, 0.141, 0.176,
  0.216, 0.261, 0.308, 0.358, 0.41, 0.464, 0.518, 0.573, 0.626, 0.678, 0.727, 0.773,
  0.814, 0.852, 0.885, 0.915, 0.938, 0.958, 0.972, 0.983, 0.992, 0.996, 0.999, 1,
];

const NIGHT_LUT = [
  0, 0.02, 0.04, 0.05, 0.07, 0.09, 0.11, 0.14, 0.18, 0.21, 0.26, 0.3, 0.36, 0.41,
  0.48, 0.54, 0.6, 0.67, 0.74, 0.79, 0.85, 0.91, 0.98, 1,
];

const PAN_LUT = [
  0, 0.25, 0.5, 1.25, 2.5, 4.25, 6.5, 9.5, 13.25, 17.5, 22.5, 28.25, 34.25, 40.75,
  47.75, 55.25, 62.75, 70.5, 78.5, 86.5, 94.25, 101.5, 108.5, 114.75, 120.75, 125.75,
  130.25, 133.75, 136.5, 138.5, 139.5, 139.75,
].map((v) => v / 139.75);

const LEDGE_LUT = [
  1.02, 0.978, 0.95, 0.921, 0.895, 0.871, 0.851, 0.834, 0.818, 0.807, 0.801, 0.799,
];

function sampleLut(lut: number[], frameOffset: number): number {
  if (frameOffset <= 0) return lut[0];
  if (frameOffset >= lut.length - 1) return lut[lut.length - 1];
  const i = Math.floor(frameOffset);
  const f = frameOffset - i;
  return lut[i] + (lut[i + 1] - lut[i]) * f;
}

const VERT_SHADER = `#version 300 es
in vec2 a_uv;
uniform float u_px;
uniform float u_pw;
uniform float u_ph;
uniform float u_W;
uniform float u_H;
uniform float u_offset;
uniform float u_pan;
out vec2 v_uv;

void main() {
  v_uv = a_uv;
  float xf = u_px + a_uv.x * u_pw;
  float d = (xf - u_W * 0.5) / u_W;
  float r = min(0.32, 0.022 + 1.02 * pow(abs(d), 1.5));
  float x = xf + u_offset;
  float y = a_uv.y * u_ph - u_pan * r * u_H;
  float ndcX = (x / u_W) * 2.0 - 1.0;
  float ndcY = 1.0 - (y / u_H) * 2.0;
  gl_Position = vec4(ndcX, ndcY, 0.0, 1.0);
}
`;

const FRAG_SHADER = `#version 300 es
precision highp float;
in vec2 v_uv;
uniform sampler2D u_day;
uniform sampler2D u_night;
uniform float u_nightAmount;
out vec4 outColor;

float mirrorCoord(float t) {
  if (t < 0.0) return -t;
  if (t > 1.0) return 2.0 - t;
  return t;
}

void main() {
  float u = mirrorCoord(v_uv.x);
  float v = clamp(v_uv.y, 0.0, 1.0);
  vec4 dayCol = texture(u_day, vec2(u, v));
  float nightShift = 0.0016 * clamp((0.87 - u) / 0.37, 0.0, 1.0);
  vec4 nightCol = texture(u_night, vec2(clamp(u + nightShift, 0.0, 1.0), v));
  outColor = mix(dayCol, nightCol, u_nightAmount);
}
`;

function compileShader(gl: WebGL2RenderingContext, type: number, src: string): WebGLShader {
  const shader = gl.createShader(type);
  if (!shader) throw new Error("Failed to create WebGL shader");
  gl.shaderSource(shader, src);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const info = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    throw new Error(`Shader compile failed: ${info}`);
  }
  return shader;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.decoding = "async";
    img.onload = async () => {
      try {
        if ("decode" in img) await img.decode();
      } catch {
        // Ignore decode warning if image already loaded
      }
      resolve(img);
    };
    img.onerror = () => reject(new Error(`Failed to load ${src}`));
    img.src = src;
  });
}

function createTexture(gl: WebGL2RenderingContext, img: HTMLImageElement): WebGLTexture {
  const tex = gl.createTexture()!;
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.generateMipmap(gl.TEXTURE_2D);
  return tex;
}

interface NocheVivaHeroProps {
  mode: "landing" | "login";
  title?: string;
  subtitle?: string;
  children?: React.ReactNode;
}

export function NocheVivaHero({
  mode,
  title = "EDUPAY LEADFLOW",
  subtitle = "Bengaluru Education Payment Gateway — Automated Split Settlements & Outreach Command Center",
  children,
}: NocheVivaHeroProps) {
  const heroRef = useRef<HTMLElement | null>(null);
  const layersRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const bandRef = useRef<HTMLDivElement | null>(null);
  const titleRef = useRef<HTMLHeadingElement | null>(null);
  const halfLeftRef = useRef<HTMLDivElement | null>(null);
  const halfRightRef = useRef<HTMLDivElement | null>(null);
  const facadeImgLeftRef = useRef<HTMLImageElement | null>(null);
  const facadeImgRightRef = useRef<HTMLImageElement | null>(null);
  const fallbackDayRef = useRef<HTMLImageElement | null>(null);
  const fallbackNightRef = useRef<HTMLImageElement | null>(null);

  const [fallbackActive, setFallbackActive] = useState(false);
  const [assetsReady, setAssetsReady] = useState(false);
  const [scrollHintHidden, setScrollHintHidden] = useState(false);

  const [urls, setUrls] = useState<{
    day: string;
    night: string;
    facade: string;
    band: string;
  } | null>(null);

  useEffect(() => {
    const W = window.innerWidth;
    const H = window.innerHeight;
    const streetCssW = Math.max(W, H * 1.26 * 1.506);
    const facadeCssW = Math.max(W, H * 1.5);
    setUrls({
      day: pickProxyUrl(SOURCES.day, streetCssW, true),
      night: pickProxyUrl(SOURCES.night, streetCssW, true),
      facade: pickProxyUrl(SOURCES.facade, facadeCssW, false),
      band: pickProxyUrl(SOURCES.band, W, false),
    });
  }, []);

  useEffect(() => {
    if (!urls) return;
    if ("scrollRestoration" in window.history) {
      window.history.scrollRestoration = "manual";
    }
    if (mode === "landing") {
      window.scrollTo(0, 0);
    }

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let disposed = false;
    let rafId = 0;
    let resizeTimer = 0;

    let gl: WebGL2RenderingContext | null = null;
    let program: WebGLProgram | null = null;
    let pieceBuffers: Array<{
      piece: (typeof PIECES)[number];
      vao: WebGLVertexArrayObject;
      count: number;
      travel: number;
      lead: number;
      sign: number;
    }> = [];
    let uniforms: Record<string, WebGLUniformLocation | null> = {};

    let W = 1440;
    let H = 900;
    let ph = 0;
    let pw = 0;
    let px = 0;

    let introStartMs: number | null = null;
    let sCur = mode === "login" ? 0.58 : 0;
    let sVel = 0;
    let lastFrameMs = 0;
    let useSimpleFallback = false;

    const layoutGeometry = () => {
      const hero = heroRef.current;
      if (!hero) return;
      W = hero.clientWidth || window.innerWidth;
      H = hero.clientHeight || window.innerHeight;

      ph = Math.max(W / 1.506, 1.26 * H);
      pw = 1.506 * ph;
      px = (W - pw) / 2;

      // Facade cover sizing & 17/664 gap
      const fw = Math.max(W, H * 1.5);
      const fh = fw / 1.5;
      const gap = (8.5 / 664) * W;

      if (halfLeftRef.current && facadeImgLeftRef.current) {
        halfLeftRef.current.style.width = `${W / 2 - gap}px`;
        facadeImgLeftRef.current.style.width = `${fw}px`;
        facadeImgLeftRef.current.style.height = `${fh}px`;
        facadeImgLeftRef.current.style.left = `${W / 2 - gap - fw / 2}px`;
        facadeImgLeftRef.current.style.top = `${(H - fh) / 2}px`;
      }
      if (halfRightRef.current && facadeImgRightRef.current) {
        halfRightRef.current.style.width = `${W / 2 - gap}px`;
        facadeImgRightRef.current.style.width = `${fw}px`;
        facadeImgRightRef.current.style.height = `${fh}px`;
        facadeImgRightRef.current.style.left = `${-fw / 2}px`;
        facadeImgRightRef.current.style.top = `${(H - fh) / 2}px`;
      }

      // Ledge band & title sizing
      if (bandRef.current) {
        bandRef.current.style.height = `${(1 - 0.799 + 0.03) * H}px`;
      }
      if (titleRef.current) {
        const fontSize = Math.min(0.095 * H, 0.082 * W, 118);
        titleRef.current.style.fontSize = `${Math.max(24, fontSize)}px`;
        titleRef.current.style.top = `${Math.max(12, (1 - 0.799) * H * 0.24)}px`;
      }

      // WebGL canvas size
      const canvas = canvasRef.current;
      if (canvas && gl) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.round(W * dpr);
        canvas.height = Math.round(H * dpr);
        canvas.style.width = `${W}px`;
        canvas.style.height = `${H}px`;
        gl.viewport(0, 0, canvas.width, canvas.height);
      }

      // Recompute piece travel offsets based on visible center
      for (const pb of pieceBuffers) {
        const x0 = Math.max(0, px + pb.piece.u0 * pw);
        const x1 = Math.min(W, px + pb.piece.u1 * pw);
        const c = x1 > x0 ? ((x0 + x1) * 0.5) / W : 0.5;
        const containsCenter = x0 <= W * 0.5 && x1 >= W * 0.5;
        const travel = containsCenter ? 0 : 0.93 * Math.abs(c - 0.5) * W;
        pb.travel = travel;
        pb.lead = Math.max(0, 0.25 * (0.41 - travel / W));
        pb.sign = c < 0.5 ? 1 : -1;
      }
    };

    const renderFrame = (nowMs: number) => {
      if (disposed) return;

      const dt = lastFrameMs ? Math.min(0.05, (nowMs - lastFrameMs) / 1000) : 0.016;
      lastFrameMs = nowMs;

      const T =
        reducedMotion || introStartMs === null
          ? 2.0
          : (nowMs - introStartMs) / 1000 - 0.4;

      const frameF = Math.max(0, T * 30);
      const sVal = reducedMotion ? 1 : T < 0 ? 0 : sampleLut(FACADE_S, frameF);
      const facadeShift = sVal * W;
      const facadeGone = facadeShift > W / 2 + 2;

      if (halfLeftRef.current && halfRightRef.current) {
        if (facadeGone) {
          halfLeftRef.current.style.visibility = "hidden";
          halfRightRef.current.style.visibility = "hidden";
        } else {
          halfLeftRef.current.style.visibility = "visible";
          halfRightRef.current.style.visibility = "visible";
          halfLeftRef.current.style.transform = `translate3d(${-facadeShift}px, 0, 0)`;
          halfRightRef.current.style.transform = `translate3d(${facadeShift}px, 0, 0)`;
        }
      }

      if (layersRef.current) {
        if (facadeGone || reducedMotion) {
          layersRef.current.style.clipPath = "none";
        } else {
          const halfWin = (8.5 / 664 + sVal - 8 / 664) * W;
          const clipX = Math.max(0, W / 2 - halfWin);
          layersRef.current.style.clipPath = `inset(0px ${clipX}px 0px ${clipX}px)`;
        }
      }

      // Scroll-driven target (for landing) or atmospheric dusk settle (for login)
      const introDone = reducedMotion || T >= 1.17;
      let targetSp = 0;
      if (mode === "landing") {
        const scrollable = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
        const sp = Math.max(0, Math.min(1, window.scrollY / scrollable));
        targetSp = introDone ? sp : 0;
        if (sp > 0.04) setScrollHintHidden(true);
      } else {
        targetSp = introDone ? 0.68 : 0;
      }

      if (reducedMotion) {
        sCur = targetSp;
        sVel = 0;
      } else {
        const omega = 9;
        const accel = omega * omega * (targetSp - sCur) - 2 * omega * sVel;
        sVel += accel * dt;
        sCur += sVel * dt;
        if (Math.abs(targetSp - sCur) < 1e-4 && Math.abs(sVel) < 1e-4) {
          sCur = targetSp;
          sVel = 0;
        }
      }

      const k = 113 + sCur * 35;
      const nightAmount = sampleLut(NIGHT_LUT, k - 113);
      const pan = sampleLut(PAN_LUT, k - 116);
      const ledgeTopFrac = sampleLut(LEDGE_LUT, k - 137);

      if (bandRef.current) {
        bandRef.current.style.transform = `translate3d(0, ${ledgeTopFrac * H}px, 0)`;
      }

      if (useSimpleFallback) {
        if (fallbackDayRef.current && fallbackNightRef.current) {
          const risePx = pan * 0.2 * H;
          fallbackDayRef.current.style.transform = `translate3d(0, ${-risePx}px, 0)`;
          fallbackNightRef.current.style.transform = `translate3d(0, ${-risePx}px, 0)`;
          fallbackNightRef.current.style.opacity = `${nightAmount}`;
        }
      } else if (gl && program) {
        gl.clearColor(0.922, 0.882, 0.843, 1);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.useProgram(program);
        gl.uniform1f(uniforms.u_px, px);
        gl.uniform1f(uniforms.u_pw, pw);
        gl.uniform1f(uniforms.u_ph, ph);
        gl.uniform1f(uniforms.u_W, W);
        gl.uniform1f(uniforms.u_H, H);
        gl.uniform1f(uniforms.u_pan, pan);
        gl.uniform1f(uniforms.u_nightAmount, nightAmount);

        // Draw inner pieces first, outer last
        for (const pb of pieceBuffers) {
          const pVal = reducedMotion ? 1 : sampleLut(PIECE_P, (T + pb.lead) * 30);
          const offset = pb.sign * (1 - pVal) * pb.travel;
          gl.uniform1f(uniforms.u_offset, offset);
          gl.bindVertexArray(pb.vao);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, pb.count);
        }
      }

      const settled =
        introDone &&
        facadeGone &&
        Math.abs(targetSp - sCur) < 1e-4 &&
        Math.abs(sVel) < 1e-4;

      if (!settled) {
        rafId = requestAnimationFrame(renderFrame);
      } else {
        rafId = 0;
      }
    };

    const scheduleFrame = () => {
      if (!rafId && !disposed) {
        lastFrameMs = 0;
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    const init = async () => {
      const timeoutPromise = new Promise<never>((_, reject) =>
        window.setTimeout(() => reject(new Error("Image load timeout")), 9000)
      );

      try {
        const [dayImg, nightImg] = await Promise.race([
          Promise.all([
            loadImage(urls.day),
            loadImage(urls.night),
            loadImage(urls.facade),
            loadImage(urls.band),
            document.fonts?.ready ?? Promise.resolve(),
          ]),
          timeoutPromise,
        ]);

        if (disposed) return;

        const canvas = canvasRef.current;
        const context = canvas?.getContext("webgl2", { antialias: true, alpha: false });
        if (!canvas || !context) {
          useSimpleFallback = true;
          setFallbackActive(true);
        } else {
          gl = context;
          const vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SHADER);
          const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SHADER);
          program = gl.createProgram()!;
          gl.attachShader(program, vs);
          gl.attachShader(program, fs);
          gl.linkProgram(program);

          uniforms = {
            u_px: gl.getUniformLocation(program, "u_px"),
            u_pw: gl.getUniformLocation(program, "u_pw"),
            u_ph: gl.getUniformLocation(program, "u_ph"),
            u_W: gl.getUniformLocation(program, "u_W"),
            u_H: gl.getUniformLocation(program, "u_H"),
            u_offset: gl.getUniformLocation(program, "u_offset"),
            u_pan: gl.getUniformLocation(program, "u_pan"),
            u_nightAmount: gl.getUniformLocation(program, "u_nightAmount"),
            u_day: gl.getUniformLocation(program, "u_day"),
            u_night: gl.getUniformLocation(program, "u_night"),
          };

          const dayTex = createTexture(gl, dayImg);
          const nightTex = createTexture(gl, nightImg);
          gl.useProgram(program);
          gl.activeTexture(gl.TEXTURE0);
          gl.bindTexture(gl.TEXTURE_2D, dayTex);
          gl.uniform1i(uniforms.u_day, 0);
          gl.activeTexture(gl.TEXTURE1);
          gl.bindTexture(gl.TEXTURE_2D, nightTex);
          gl.uniform1i(uniforms.u_night, 1);

          // Build 8 triangle-strip VAOs (48 columns × 2 rows) sorted inner-to-outer
          const sorted = [...PIECES].sort((a, b) => a.order - b.order);
          const cols = 48;
          pieceBuffers = sorted.map((piece) => {
            const startU = piece.isOuterLeft ? piece.u0 - 0.09 : piece.u0;
            const endU = piece.isOuterRight ? piece.u1 + 0.09 : piece.u1;
            const verts = new Float32Array((cols + 1) * 2 * 2);
            let idx = 0;
            for (let i = 0; i <= cols; i++) {
              const u = startU + (endU - startU) * (i / cols);
              verts[idx++] = u;
              verts[idx++] = 0;
              verts[idx++] = u;
              verts[idx++] = 1;
            }
            const vao = gl!.createVertexArray()!;
            gl!.bindVertexArray(vao);
            const buf = gl!.createBuffer()!;
            gl!.bindBuffer(gl!.ARRAY_BUFFER, buf);
            gl!.bufferData(gl!.ARRAY_BUFFER, verts, gl!.STATIC_DRAW);
            const loc = gl!.getAttribLocation(program!, "a_uv");
            gl!.enableVertexAttribArray(loc);
            gl!.vertexAttribPointer(loc, 2, gl!.FLOAT, false, 0, 0);
            return {
              piece,
              vao,
              count: (cols + 1) * 2,
              travel: 0,
              lead: 0,
              sign: 1,
            };
          });
        }
      } catch {
        if (disposed) return;
        useSimpleFallback = true;
        setFallbackActive(true);
      }

      layoutGeometry();
      introStartMs = performance.now();
      setAssetsReady(true);
      scheduleFrame();
    };

    layoutGeometry();
    init();

    const onScroll = () => scheduleFrame();
    const onResize = () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        layoutGeometry();
        scheduleFrame();
      }, 120);
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);

    return () => {
      disposed = true;
      if (rafId) cancelAnimationFrame(rafId);
      window.clearTimeout(resizeTimer);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
    };
  }, [urls, mode]);

  const wrapperClass = mode === "landing" ? "relative h-[260svh] w-full bg-[#0b0b0c]" : "relative h-[100svh] w-full overflow-hidden bg-[#0b0b0c]";

  return (
    <div
      className={wrapperClass}
      style={{ ["--u" as string]: "calc(100vw / 1440)" }}
    >
      <main
        ref={heroRef}
        className="sticky top-0 h-[100svh] w-full overflow-hidden"
        style={{ backgroundColor: "var(--stage)" }}
      >
        {/* Fallback image plates (shown when WebGL2 unavailable or timeout) */}
        <div
          className={`pointer-events-none absolute inset-0 z-0 overflow-hidden ${
            fallbackActive ? "block" : "hidden"
          }`}
        >
          {urls && (
            <>
              <img
                ref={fallbackDayRef}
                src={urls.day}
                alt="EduPay LeadFlow daylight street backdrop"
                className="h-[126%] w-full object-cover"
              />
              <img
                ref={fallbackNightRef}
                src={urls.night}
                alt="EduPay LeadFlow neon night street backdrop"
                className="absolute inset-0 h-[126%] w-full object-cover opacity-0"
              />
            </>
          )}
        </div>

        {/* WebGL2 Layer Canvas */}
        <div
          id="layers"
          ref={layersRef}
          className="absolute inset-0 z-[1] overflow-hidden"
        >
          <canvas ref={canvasRef} className="block h-full w-full" />
        </div>

        {/* Optional atmospheric scrim on login mode so login form pops cleanly */}
        {mode === "login" && (
          <div className="pointer-events-none absolute inset-0 z-[2] bg-gradient-to-b from-slate-950/35 via-slate-950/45 to-slate-950/75" />
        )}

        {/* Dark Stone Ledge Band + Title */}
        <div
          ref={bandRef}
          className="absolute left-0 top-0 z-[2] w-full bg-[#0b0b0c]"
          style={{
            backgroundImage: urls ? `url("${urls.band}")` : undefined,
            backgroundSize: "cover",
            backgroundPosition: "50% 0",
            transform: "translate3d(0, 102%, 0)",
          }}
        >
          <h1
            ref={titleRef}
            className="nv-title absolute right-[3vw] m-0 whitespace-nowrap leading-none tracking-[0.01em] text-[#f4f2ee]"
            style={{
              textShadow:
                "0 0 18px rgba(255,255,255,.22), 0 0 2px rgba(255,255,255,.5)",
            }}
          >
            {title}
          </h1>

          {/* Subtitle + CTA on landing page inside the stone ledge */}
          {mode === "landing" && (
            <div className="absolute bottom-[16%] left-[4vw] right-[4vw] flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between sm:gap-4">
              <p className="nv-nav hidden max-w-md text-xs text-white/75 sm:block sm:text-sm">
                {subtitle}
              </p>
              <Link
                href="/login"
                className="nv-nav inline-flex min-h-[40px] w-fit items-center gap-2 rounded-full bg-indigo-600 px-5 py-2 text-xs font-medium text-white shadow-lg transition hover:bg-indigo-500 sm:min-h-[44px] sm:text-sm"
              >
                Open Command Center
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          )}
        </div>

        {/* Two Cream Colonial Facade Halves */}
        <div
          ref={halfLeftRef}
          className="pointer-events-none absolute left-0 top-0 z-[3] h-full overflow-hidden"
          style={{ backgroundColor: "var(--stage)" }}
        >
          {urls && (
            <img
              ref={facadeImgLeftRef}
              src={urls.facade}
              alt=""
              crossOrigin="anonymous"
              className="absolute max-w-none select-none"
            />
          )}
        </div>
        <div
          ref={halfRightRef}
          className="pointer-events-none absolute right-0 top-0 z-[3] h-full overflow-hidden"
          style={{ backgroundColor: "var(--stage)" }}
        >
          {urls && (
            <img
              ref={facadeImgRightRef}
              src={urls.facade}
              alt=""
              crossOrigin="anonymous"
              className="absolute max-w-none select-none"
            />
          )}
        </div>

        {/* Center slot (used by Login page for the auth card) */}
        {children && (
          <div className="relative z-[4] flex h-full w-full items-center justify-center px-4 pt-20 pb-8">
            {children}
          </div>
        )}

        {/* Subtle top scrim for crisp nav contrast over day/night sky */}
        <div className="pointer-events-none absolute inset-x-0 top-0 z-[4] h-28 bg-gradient-to-b from-black/55 via-black/20 to-transparent" />

        {/* Top Navigation Bar */}
        <nav
          className="nv-nav nv-nav-bar absolute left-0 right-0 top-0 z-[5] flex items-center justify-between text-white transition-opacity duration-700"
          style={{ opacity: assetsReady ? 1 : 0.85 }}
        >
          {/* Centre Arched Gateway SVG Logo */}
          <Link
            href="/"
            aria-label="EduPay LeadFlow home"
            className="nv-nav-logo flex items-center justify-center text-white transition hover:opacity-90"
          >
            <svg viewBox="0 0 44 50" fill="currentColor" className="h-full w-full">
              <path d="M4 50V20C4 9 12 2 22 2s18 7 18 18v30h-7V20c0-6.6-4.9-11-11-11S11 13.4 11 20v30z" />
              <circle cx="22" cy="24" r="5.5" />
              <path d="M16 50V36h12v14h-4.5v-9.5h-3V50z" />
            </svg>
          </Link>

          <div className="nv-nav-row w-full flex items-center justify-between">
            <div className="nv-nav-group">
              <Link href="/login" className="nv-nav-link hover:opacity-75">
                pipeline
              </Link>
              <Link href="/login" className="nv-nav-link hover:opacity-75">
                analytics
              </Link>
              <Link href="/login" className="nv-nav-link hover:opacity-75">
                workflow
              </Link>
            </div>

            <div className="nv-nav-group">
              <Link
                href="/login"
                className="nv-nav-link hidden hover:opacity-75 sm:inline-flex"
              >
                bengaluru
              </Link>
              <Link
                href="/login"
                className="nv-nav-link inline-flex items-center gap-1.5 rounded-full border border-white/60 bg-white/15 px-3.5 py-1.5 font-medium text-white backdrop-blur-md transition hover:bg-white hover:text-slate-900"
              >
                login
              </Link>
            </div>
          </div>
        </nav>

        {/* Subtle Scroll Hint on Landing Page */}
        {mode === "landing" && !scrollHintHidden && assetsReady && (
          <div className="nv-nav pointer-events-none absolute bottom-6 left-1/2 z-[4] -translate-x-1/2 rounded-full border border-white/25 bg-black/35 px-4 py-1.5 text-[11px] tracking-widest text-white/90 uppercase backdrop-blur-sm">
            Scroll to enter neon night ↓
          </div>
        )}
      </main>
    </div>
  );
}
