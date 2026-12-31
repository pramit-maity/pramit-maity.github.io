'use client';

import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import { usePrefersReducedMotion } from '@/hooks/useMedia';
import { useTheme } from '@/components/providers/ThemeProvider';

const VERTEX = `
attribute vec2 aPosition;
varying vec2 vUv;
void main() {
  vUv = aPosition * 0.5 + 0.5;
  gl_Position = vec4(aPosition, 0.0, 1.0);
}`;

const FRAGMENT = `
precision highp float;
varying vec2 vUv;
uniform sampler2D uImage;
uniform vec2 uResolution;
uniform float uTime;
uniform vec4 uRipples[4];
uniform vec3 uHover;
uniform float uDots;
uniform vec3 uPaper;
uniform vec3 uInk;
uniform vec3 uAccent;

void main() {
  float aspect = uResolution.x / max(1.0, uResolution.y);
  vec2 view = vUv;

  // Water surface: travelling ripples push the sampled avatar pixels outward.
  vec2 aspectScale = vec2(aspect, 1.0);
  vec2 push = vec2(0.0);
  float sheen = 0.0;
  float trough = 0.0;
  float tension = 0.0;

  for (int i = 0; i < 4; i++) {
    vec4 ripple = uRipples[i];
    if (ripple.w <= 0.001) continue;
    vec2 p = (view - ripple.xy) * aspectScale;
    float d = length(p) + 0.0001;
    float age = ripple.z;
    float life = exp(-age * 1.25) * ripple.w;
    float front = age * 0.46;

    // Leading crest plus a smaller follower wave, both fading with age.
    float u = d - front;
    float crest = exp(-u * u * 780.0) * life;
    float follow = exp(-pow(u + 0.1, 2.0) * 1500.0) * life;
    float wave = sin(u * 62.0 - age * 4.2);

    push += normalize(p) * (crest + follow * 0.55) * wave * 0.016;
    sheen += exp(-pow(u + 0.01, 2.0) * 5200.0) * life;
    trough += exp(-pow(u - 0.035, 2.0) * 3600.0) * life;
    tension += (crest + follow * 0.6) * 0.9;
  }

  // Soft water lens under the pointer: the surface bulges and repels the
  // image outward in a ring, with a bright meniscus at its edge.
  vec2 hp = (view - uHover.xy) * aspectScale;
  float hd = length(hp) + 0.0001;
  float lens = exp(-hd * hd * 20.0) * uHover.z;
  float bulge = exp(-hd * hd * 60.0);
  push += normalize(hp) * (bulge * 0.018 + lens * 0.006) * uHover.z;
  sheen += exp(-pow(hd - 0.07, 2.0) * 1400.0) * uHover.z * 0.6;
  trough += exp(-pow(hd - 0.03, 2.0) * 3200.0) * uHover.z * 0.5;
  tension += lens * 0.4;

  vec2 sampleUv = clamp(view + push, 0.0, 1.0);

  // Cover-fit a square avatar inside any frame aspect.
  vec2 cover = sampleUv;
  if (aspect > 1.0) {
    cover.x = (sampleUv.x - 0.5) / aspect + 0.5;
  } else {
    cover.y = (sampleUv.y - 0.5) * aspect + 0.5;
  }
  vec3 src = texture2D(uImage, clamp(cover, 0.003, 0.997)).rgb;

  float lum = dot(src, vec3(0.299, 0.587, 0.114));
  lum = smoothstep(0.04, 0.96, lum);

  // Rotated dot-matrix grid keeps the halftone cells perfectly round.
  float ang = 0.42;
  float ca = cos(ang);
  float sa = sin(ang);
  vec2 gp = vec2(view.x * aspect, view.y);
  vec2 g = mat2(ca, sa, -sa, ca) * gp * uDots;
  vec2 cell = fract(g) - 0.5;
  float dist = length(cell);

  float breathe = 0.83 + 0.03 * sin(uTime * 0.9 + g.x * 0.35 + g.y * 0.28);
  // Passing ripples shrink the dots for a moment: the ink is pushed aside.
  float repelled = clamp(tension, 0.0, 1.0);
  float radius = mix(0.58, 0.07, pow(lum, 0.85)) * breathe * (1.0 - 0.26 * repelled);
  float dotMask = 1.0 - smoothstep(radius - 0.07, radius + 0.07, dist);

  float mixT = clamp(0.5 + 0.5 * sin(view.x * 2.1 + view.y * 1.8 + 0.5), 0.0, 1.0);
  vec3 dotColor = mix(mix(uInk, src * 1.15, 0.18), uAccent, 0.16 + 0.26 * mixT);
  vec3 col = mix(uPaper, dotColor, dotMask);

  // Water light: bright crest, dark trough, and a thin accent ring.
  float sheenC = clamp(sheen, 0.0, 1.4);
  float troughC = clamp(trough, 0.0, 1.0);
  col = mix(col, vec3(1.0), clamp(sheenC * 0.42, 0.0, 0.62));
  col += uAccent * sheenC * 0.2;
  col *= 1.0 - troughC * 0.24;

  float vig = smoothstep(1.0, 0.34, distance(view, vec2(0.505, 0.5)) * 1.05);
  col *= mix(0.86, 1.0, vig);

  float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
  col += (grain - 0.5) * 0.035;

  gl_FragColor = vec4(col, 1.0);
}`;

const PALETTES = {
  light: {
    paper: [0.945, 0.925, 1.0] as [number, number, number],
    ink: [0.14, 0.095, 0.36] as [number, number, number],
    accent: [1.0, 0.42, 0.34] as [number, number, number],
  },
  dark: {
    paper: [0.055, 0.047, 0.145] as [number, number, number],
    ink: [0.82, 0.74, 1.0] as [number, number, number],
    accent: [0.35, 0.86, 1.0] as [number, number, number],
  },
};

function compile(gl: WebGLRenderingContext, type: number, source: string): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

interface HalftoneAvatarProps {
  src: string;
  alt: string;
  className?: string;
}

/**
 * Real-time WebGL halftone pass over the GitHub avatar. Pointer movement and
 * clicks add a travelling ripple distortion in the shader.
 */
export function HalftoneAvatar({ src, alt, className = '' }: HalftoneAvatarProps) {
  const { theme } = useTheme();
  const reduced = usePrefersReducedMotion();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const rippleRef = useRef<Array<{ x: number; y: number; start: number; strength: number }>>([]);
  const hoverRef = useRef({ x: 0.5, y: 0.5, tx: 0.5, ty: 0.5, strength: 0, target: 0 });
  const [imageReady, setImageReady] = useState(false);
  const [imageError, setImageError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setImageReady(false);
    setImageError(false);
    imageRef.current = null;

    const image = new window.Image();
    image.crossOrigin = 'anonymous';
    image.decoding = 'async';
    image.onload = () => {
      if (cancelled) return;
      imageRef.current = image;
      setImageReady(true);
    };
    image.onerror = () => {
      if (!cancelled) setImageError(true);
    };
    image.src = src;

    return () => {
      cancelled = true;
      image.onload = null;
      image.onerror = null;
    };
  }, [src]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const image = imageRef.current;
    if (!imageReady || !canvas || !image) return;

    const gl = canvas.getContext('webgl', {
      alpha: false,
      antialias: true,
      depth: false,
      stencil: false,
      powerPreference: 'low-power',
      preserveDrawingBuffer: false,
    });
    if (!gl) {
      setImageError(true);
      return;
    }

    const vertex = compile(gl, gl.VERTEX_SHADER, VERTEX);
    const fragment = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT);
    const program = gl.createProgram();
    if (!vertex || !fragment || !program) {
      if (vertex) gl.deleteShader(vertex);
      if (fragment) gl.deleteShader(fragment);
      if (program) gl.deleteProgram(program);
      setImageError(true);
      return;
    }
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
    gl.deleteShader(vertex);
    gl.deleteShader(fragment);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      setImageError(true);
      return;
    }
    gl.useProgram(program);

    const quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, -1, 1, 1, 1, 1, -1]), gl.STATIC_DRAW);
    const position = gl.getAttribLocation(program, 'aPosition');
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLE_FAN, 0, 4);

    const texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);

    const uniforms = {
      image: gl.getUniformLocation(program, 'uImage'),
      resolution: gl.getUniformLocation(program, 'uResolution'),
      time: gl.getUniformLocation(program, 'uTime'),
      pointer: gl.getUniformLocation(program, 'uPointer'),
      ripples: gl.getUniformLocation(program, 'uRipples[0]'),
      hover: gl.getUniformLocation(program, 'uHover'),
      dots: gl.getUniformLocation(program, 'uDots'),
      paper: gl.getUniformLocation(program, 'uPaper'),
      ink: gl.getUniformLocation(program, 'uInk'),
      accent: gl.getUniformLocation(program, 'uAccent'),
    };

    const palette = PALETTES[theme];
    gl.uniform1i(uniforms.image, 0);
    gl.uniform4fv(uniforms.ripples, new Float32Array(16));
    gl.uniform3f(uniforms.hover, 0.5, 0.5, 0);
    gl.uniform3fv(uniforms.paper, palette.paper);
    gl.uniform3fv(uniforms.ink, palette.ink);
    gl.uniform3fv(uniforms.accent, palette.accent);

    let rafId = 0;
    let disposed = false;
    let visible = true;
    let lastPaint = 0;
    const startTime = performance.now();

    const rippleData = new Float32Array(16);
    const render = (now: number) => {
      const width = canvas.width;
      const height = canvas.height;
      if (width === 0 || height === 0) return;

      const hover = hoverRef.current;
      hover.x += (hover.tx - hover.x) * 0.18;
      hover.y += (hover.ty - hover.y) * 0.18;
      hover.strength += (hover.target - hover.strength) * 0.1;
      if (hover.target === 0 && hover.strength < 0.002) hover.strength = 0;

      rippleData.fill(0);
      const list = rippleRef.current;
      for (let i = list.length - 1; i >= 0; i -= 1) {
        if ((now - list[i].start) / 1000 > 2.4) list.splice(i, 1);
      }
      const count = Math.min(4, list.length);
      for (let i = 0; i < count; i += 1) {
        const ripple = list[i];
        rippleData[i * 4] = ripple.x;
        rippleData[i * 4 + 1] = ripple.y;
        rippleData[i * 4 + 2] = Math.max(0, (now - ripple.start) / 1000);
        rippleData[i * 4 + 3] = ripple.strength;
      }

      gl.viewport(0, 0, width, height);
      gl.uniform2f(uniforms.resolution, width, height);
      gl.uniform1f(uniforms.time, reduced ? 0 : (now - startTime) / 1000);
      gl.uniform4fv(uniforms.ripples, rippleData);
      gl.uniform3f(uniforms.hover, hover.x, hover.y, hover.strength);
      gl.drawArrays(gl.TRIANGLE_FAN, 0, 4);
    };

    const loop = (now: number) => {
      if (disposed) return;
      rafId = 0;
      if (!visible) return;
      if (now - lastPaint >= 20) {
        lastPaint = now;
        render(now);
      }
      if (!reduced) rafId = requestAnimationFrame(loop);
    };

    const requestFrame = () => {
      if (!rafId && !disposed && visible) rafId = requestAnimationFrame(loop);
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      const maxSide = 900;
      const scale = Math.min(dpr, maxSide / Math.max(1, rect.width));
      const width = Math.max(2, Math.round(rect.width * scale));
      const height = Math.max(2, Math.round(rect.height * scale));
      if (width === canvas.width && height === canvas.height) return;
      canvas.width = width;
      canvas.height = height;
      gl.uniform1f(uniforms.dots, Math.max(36, Math.min(64, Math.round(rect.width / 7))));
      render(performance.now());
      requestFrame();
    };

    const addRipple = (x: number, y: number, strength: number, now: number) => {
      const list = rippleRef.current;
      list.push({ x, y, start: now, strength });
      if (list.length > 4) list.splice(0, list.length - 4);
    };

    const triggerRipple = (event: PointerEvent, strength: number) => {
      if (reduced || event.pointerType === 'touch') return;
      const rect = canvas.getBoundingClientRect();
      const x = (event.clientX - rect.left) / Math.max(1, rect.width);
      const y = 1 - (event.clientY - rect.top) / Math.max(1, rect.height);
      const hover = hoverRef.current;
      hover.tx = x;
      hover.ty = y;
      hover.target = 1;
      addRipple(x, y, strength, performance.now());
      requestFrame();
    };

    let hasLast = false;
    let lastX = 0;
    let lastY = 0;
    let lastSpawn = 0;

    const onPointerEnter = (event: PointerEvent) => {
      hasLast = true;
      lastX = event.clientX;
      lastY = event.clientY;
      lastSpawn = performance.now();
      triggerRipple(event, 0.85);
    };
    const onPointerMove = (event: PointerEvent) => {
      if (reduced || event.pointerType === 'touch') return;
      const rect = canvas.getBoundingClientRect();
      const x = (event.clientX - rect.left) / Math.max(1, rect.width);
      const y = 1 - (event.clientY - rect.top) / Math.max(1, rect.height);
      const hover = hoverRef.current;
      hover.tx = x;
      hover.ty = y;
      hover.target = 1;

      const now = performance.now();
      const distance = Math.hypot(event.clientX - lastX, event.clientY - lastY);
      if (!hasLast) {
        hasLast = true;
        lastX = event.clientX;
        lastY = event.clientY;
        lastSpawn = now;
        requestFrame();
        return;
      }
      if (now - lastSpawn < 90) return;
      if (distance < 4 && now - lastSpawn < 200) return;
      lastX = event.clientX;
      lastY = event.clientY;
      lastSpawn = now;
      // Quick pointer motion sends a stronger ring, slow motion a soft one.
      const speed = Math.min(1, distance / 28);
      addRipple(x, y, Math.min(0.72, 0.42 + speed * 0.34), now);
      requestFrame();
    };
    const onPointerDown = (event: PointerEvent) => triggerRipple(event, 1.25);
    const onPointerLeave = () => {
      hoverRef.current.target = 0;
      hasLast = false;
    };

    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    const intersection = new IntersectionObserver(
      (entries) => {
        visible = Boolean(entries[0]?.isIntersecting);
        if (visible) requestFrame();
      },
      { threshold: 0.05 },
    );
    intersection.observe(canvas);

    if (!reduced) {
      canvas.addEventListener('pointerenter', onPointerEnter);
      canvas.addEventListener('pointermove', onPointerMove);
      canvas.addEventListener('pointerdown', onPointerDown);
      canvas.addEventListener('pointerleave', onPointerLeave);
    }

    resize();
    render(performance.now());
    if (!reduced) requestFrame();

    return () => {
      disposed = true;
      if (rafId) cancelAnimationFrame(rafId);
      observer.disconnect();
      intersection.disconnect();
      canvas.removeEventListener('pointerenter', onPointerEnter);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointerleave', onPointerLeave);
      gl.deleteTexture(texture);
      gl.deleteBuffer(quad);
      gl.deleteProgram(program);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    };
  }, [imageReady, reduced, theme]);

  return (
    <div ref={wrapRef} className={`halftone ${className}`}>
      <canvas
        ref={canvasRef}
        className={`halftone__canvas ${imageReady && !imageError ? 'is-ready' : ''}`}
        role="img"
        aria-label={alt}
      />
      {!imageReady && !imageError ? (
        <div className="halftone__skeleton glass-skeleton" aria-hidden="true" />
      ) : null}
      {imageError ? (
        <Image
          src={src}
          alt={alt}
          fill
          priority
          sizes="(max-width: 1024px) 90vw, 460px"
          className="halftone__fallback"
        />
      ) : null}
    </div>
  );
}
