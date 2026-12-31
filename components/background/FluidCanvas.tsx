'use client';

import { useEffect, useRef } from 'react';
import type { Theme } from '@/components/providers/ThemeProvider';

interface FluidCanvasProps {
  theme: Theme;
}

interface FBO {
  texture: WebGLTexture;
  fbo: WebGLFramebuffer;
  width: number;
  height: number;
  texelSizeX: number;
  texelSizeY: number;
  attach: (unit: number) => number;
}

interface DoubleFBO {
  read: FBO;
  write: FBO;
  swap: () => void;
}

interface UniformMap {
  [name: string]: WebGLUniformLocation | null;
}

interface FluidProgram {
  program: WebGLProgram;
  uniforms: UniformMap;
}

interface Splat {
  x: number;
  y: number;
  dx: number;
  dy: number;
  color: [number, number, number];
  radius: number;
}

const VERTEX_SHADER = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aPosition;
out vec2 vUv;
void main() {
  vUv = aPosition * 0.5 + 0.5;
  gl_Position = vec4(aPosition, 0.0, 1.0);
}`;

const FRAGMENT_SHADERS = {
  copy: `#version 300 es
precision highp float;
precision highp sampler2D;
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uTexture;
void main() {
  fragColor = texture(uTexture, vUv);
}`,
  clear: `#version 300 es
precision highp float;
precision highp sampler2D;
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uTexture;
uniform float value;
void main() {
  fragColor = value * texture(uTexture, vUv);
}`,
  splat: `#version 300 es
precision highp float;
precision highp sampler2D;
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uTarget;
uniform float aspectRatio;
uniform vec3 color;
uniform vec2 point;
uniform float radius;
void main() {
  vec2 p = vUv - point;
  p.x *= aspectRatio;
  vec3 splat = exp(-dot(p, p) / radius) * color;
  vec3 base = texture(uTarget, vUv).xyz;
  fragColor = vec4(base + splat, 1.0);
}`,
  advection: `#version 300 es
precision highp float;
precision highp sampler2D;
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uVelocity;
uniform sampler2D uSource;
uniform vec2 uVelTexel;
uniform float dt;
uniform float dissipation;
void main() {
  vec2 vel = texture(uVelocity, vUv).xy;
  vec2 coord = vUv - dt * vel * uVelTexel;
  vec4 result = texture(uSource, coord);
  float decay = 1.0 + dissipation * dt;
  fragColor = result / decay;
}`,
  divergence: `#version 300 es
precision highp float;
precision highp sampler2D;
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uVelocity;
uniform vec2 uTexel;
void main() {
  float L = texture(uVelocity, vUv - vec2(uTexel.x, 0.0)).x;
  float R = texture(uVelocity, vUv + vec2(uTexel.x, 0.0)).x;
  float B = texture(uVelocity, vUv - vec2(0.0, uTexel.y)).y;
  float T = texture(uVelocity, vUv + vec2(0.0, uTexel.y)).y;
  float div = 0.5 * (R - L + T - B);
  fragColor = vec4(div, 0.0, 0.0, 1.0);
}`,
  curl: `#version 300 es
precision highp float;
precision highp sampler2D;
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uVelocity;
uniform vec2 uTexel;
void main() {
  float L = texture(uVelocity, vUv - vec2(uTexel.x, 0.0)).y;
  float R = texture(uVelocity, vUv + vec2(uTexel.x, 0.0)).y;
  float B = texture(uVelocity, vUv - vec2(0.0, uTexel.y)).x;
  float T = texture(uVelocity, vUv + vec2(0.0, uTexel.y)).x;
  float vorticity = R - L - T + B;
  fragColor = vec4(0.5 * vorticity, 0.0, 0.0, 1.0);
}`,
  vorticity: `#version 300 es
precision highp float;
precision highp sampler2D;
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uVelocity;
uniform sampler2D uCurl;
uniform vec2 uTexel;
uniform float curl;
uniform float dt;
void main() {
  float L = texture(uCurl, vUv - vec2(uTexel.x, 0.0)).x;
  float R = texture(uCurl, vUv + vec2(uTexel.x, 0.0)).x;
  float B = texture(uCurl, vUv - vec2(0.0, uTexel.y)).x;
  float T = texture(uCurl, vUv + vec2(0.0, uTexel.y)).x;
  float C = texture(uCurl, vUv).x;
  vec2 force = 0.5 * vec2(abs(T) - abs(B), abs(R) - abs(L));
  force /= length(force) + 0.0001;
  force *= curl * C;
  force.y *= -1.0;
  vec2 velocity = texture(uVelocity, vUv).xy;
  velocity += force * dt;
  velocity = clamp(velocity, vec2(-1000.0), vec2(1000.0));
  fragColor = vec4(velocity, 0.0, 1.0);
}`,
  pressure: `#version 300 es
precision highp float;
precision highp sampler2D;
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uPressure;
uniform sampler2D uDivergence;
uniform vec2 uTexel;
void main() {
  float L = texture(uPressure, vUv - vec2(uTexel.x, 0.0)).x;
  float R = texture(uPressure, vUv + vec2(uTexel.x, 0.0)).x;
  float B = texture(uPressure, vUv - vec2(0.0, uTexel.y)).x;
  float T = texture(uPressure, vUv + vec2(0.0, uTexel.y)).x;
  float divergence = texture(uDivergence, vUv).x;
  float pressure = (L + R + B + T - divergence) * 0.25;
  fragColor = vec4(pressure, 0.0, 0.0, 1.0);
}`,
  gradientSubtract: `#version 300 es
precision highp float;
precision highp sampler2D;
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uPressure;
uniform sampler2D uVelocity;
uniform vec2 uTexel;
void main() {
  float L = texture(uPressure, vUv - vec2(uTexel.x, 0.0)).x;
  float R = texture(uPressure, vUv + vec2(uTexel.x, 0.0)).x;
  float B = texture(uPressure, vUv - vec2(0.0, uTexel.y)).x;
  float T = texture(uPressure, vUv + vec2(0.0, uTexel.y)).x;
  vec2 velocity = texture(uVelocity, vUv).xy;
  velocity -= vec2(R - L, T - B);
  fragColor = vec4(velocity, 0.0, 1.0);
}`,
  display: `#version 300 es
precision highp float;
precision highp sampler2D;
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uTexture;
uniform float uOpacity;
void main() {
  vec3 dye = texture(uTexture, vUv).rgb;
  float m = max(dye.r, max(dye.g, dye.b));
  float alpha = clamp(pow(m, 0.72) * uOpacity, 0.0, 0.85);
  vec3 color = m > 0.0001 ? dye / m : vec3(0.0);
  fragColor = vec4(color * alpha, alpha);
}`,
};

const PALETTES: Record<Theme, { colors: Array<[number, number, number]>; opacity: number }> = {
  light: {
    colors: [
      [0.38, 0.23, 0.92],
      [0.96, 0.36, 0.27],
      [0.05, 0.56, 0.72],
      [0.9, 0.2, 0.58],
      [0.95, 0.55, 0.08],
    ],
    opacity: 0.44,
  },
  dark: {
    colors: [
      [0.62, 0.47, 1.0],
      [0.28, 0.86, 1.0],
      [1.0, 0.38, 0.78],
      [1.0, 0.62, 0.38],
      [0.42, 1.0, 0.77],
    ],
    opacity: 0.36,
  },
};

function compileShader(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader | null {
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

function createProgram(
  gl: WebGL2RenderingContext,
  vertexSource: string,
  fragmentSource: string,
  uniformNames: string[],
): FluidProgram | null {
  const vertex = compileShader(gl, gl.VERTEX_SHADER, vertexSource);
  const fragment = compileShader(gl, gl.FRAGMENT_SHADER, fragmentSource);
  if (!vertex || !fragment) {
    if (vertex) gl.deleteShader(vertex);
    if (fragment) gl.deleteShader(fragment);
    return null;
  }
  const program = gl.createProgram();
  if (!program) return null;
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  gl.deleteShader(vertex);
  gl.deleteShader(fragment);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }
  const uniforms: UniformMap = {};
  for (const name of uniformNames) {
    uniforms[name] = gl.getUniformLocation(program, name);
  }
  return { program, uniforms };
}

/** A compact GPU fluid solver (semi-Lagrangian advection + Jacobi pressure) rendered in WebGL2. */
export function FluidCanvas({ theme }: FluidCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const themeRef = useRef<Theme>(theme);
  const pointerRef = useRef({ x: 0.5, y: 0.5, hasLast: false, colorIndex: 0 });

  useEffect(() => {
    themeRef.current = theme;
  }, [theme]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    // A fresh canvas belongs to this effect run. When React replays effects in
    // development, the old canvas is removed with its context instead of being
    // reused as a lost WebGL canvas (which paints as a flat grey sheet).
    const canvas = document.createElement('canvas');
    canvas.className = 'fluid-canvas__gl';
    canvas.setAttribute('aria-hidden', 'true');
    container.appendChild(canvas);

    const gl = canvas.getContext('webgl2', {
      alpha: true,
      depth: false,
      stencil: false,
      antialias: false,
      premultipliedAlpha: true,
      powerPreference: 'low-power',
    });
    if (!gl) {
      canvas.remove();
      return;
    }
    if (!gl.getExtension('EXT_color_buffer_float')) {
      canvas.remove();
      return;
    }

    const programs = {
      copy: createProgram(gl, VERTEX_SHADER, FRAGMENT_SHADERS.copy, ['uTexture']),
      clear: createProgram(gl, VERTEX_SHADER, FRAGMENT_SHADERS.clear, ['uTexture', 'value']),
      splat: createProgram(gl, VERTEX_SHADER, FRAGMENT_SHADERS.splat, [
        'uTarget',
        'aspectRatio',
        'color',
        'point',
        'radius',
      ]),
      advection: createProgram(gl, VERTEX_SHADER, FRAGMENT_SHADERS.advection, [
        'uVelocity',
        'uSource',
        'uVelTexel',
        'dt',
        'dissipation',
      ]),
      divergence: createProgram(gl, VERTEX_SHADER, FRAGMENT_SHADERS.divergence, [
        'uVelocity',
        'uTexel',
      ]),
      curl: createProgram(gl, VERTEX_SHADER, FRAGMENT_SHADERS.curl, ['uVelocity', 'uTexel']),
      vorticity: createProgram(gl, VERTEX_SHADER, FRAGMENT_SHADERS.vorticity, [
        'uVelocity',
        'uCurl',
        'uTexel',
        'curl',
        'dt',
      ]),
      pressure: createProgram(gl, VERTEX_SHADER, FRAGMENT_SHADERS.pressure, [
        'uPressure',
        'uDivergence',
        'uTexel',
      ]),
      gradientSubtract: createProgram(gl, VERTEX_SHADER, FRAGMENT_SHADERS.gradientSubtract, [
        'uPressure',
        'uVelocity',
        'uTexel',
      ]),
      display: createProgram(gl, VERTEX_SHADER, FRAGMENT_SHADERS.display, [
        'uTexture',
        'uOpacity',
      ]),
    };

    if (Object.values(programs).some((program) => program === null)) {
      canvas.remove();
      return;
    }
    const p = programs as Record<keyof typeof programs, FluidProgram>;

    // Fullscreen quad.
    const quadBuffer = gl.createBuffer();
    const indexBuffer = gl.createBuffer();
    if (!quadBuffer || !indexBuffer) return;
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, -1, 1, 1, 1, 1, -1]),
      gl.STATIC_DRAW,
    );
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array([0, 1, 2, 0, 2, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    const blit = (target: FBO | null) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.fbo : null);
      gl.viewport(0, 0, target ? target.width : canvas.width, target ? target.height : canvas.height);
      gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0);
    };

    const deleteFBO = (target: FBO | null) => {
      if (!target) return;
      gl.deleteFramebuffer(target.fbo);
      gl.deleteTexture(target.texture);
    };

    const createFBO = (width: number, height: number, filter: number): FBO | null => {
      gl.activeTexture(gl.TEXTURE0);
      const texture = gl.createTexture();
      if (!texture) return null;
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, width, height, 0, gl.RGBA, gl.HALF_FLOAT, null);

      const fbo = gl.createFramebuffer();
      if (!fbo) {
        gl.deleteTexture(texture);
        return null;
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
      const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
      if (status !== gl.FRAMEBUFFER_COMPLETE) {
        gl.deleteFramebuffer(fbo);
        gl.deleteTexture(texture);
        return null;
      }
      gl.viewport(0, 0, width, height);
      gl.clearColor(0, 0, 0, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);

      return {
        texture,
        fbo,
        width,
        height,
        texelSizeX: 1 / width,
        texelSizeY: 1 / height,
        attach(unit: number) {
          gl.activeTexture(gl.TEXTURE0 + unit);
          gl.bindTexture(gl.TEXTURE_2D, texture);
          return unit;
        },
      };
    };

    const createDoubleFBO = (width: number, height: number, filter: number): DoubleFBO | null => {
      const read = createFBO(width, height, filter);
      const write = createFBO(width, height, filter);
      if (!read || !write) {
        deleteFBO(read);
        deleteFBO(write);
        return null;
      }
      return {
        read,
        write,
        swap() {
          const temp = this.read;
          this.read = this.write;
          this.write = temp;
        },
      };
    };

    let simWidth = 0;
    let simHeight = 0;
    let dyeWidth = 0;
    let dyeHeight = 0;
    let velocity: DoubleFBO | null = null;
    let dye: DoubleFBO | null = null;
    let divergence: FBO | null = null;
    let curl: FBO | null = null;
    let pressure: DoubleFBO | null = null;

    const isSmallScreen = () => window.innerWidth < 700;
    const pressureIterations = () => (isSmallScreen() ? 10 : 16);

    const getResolution = (base: number): [number, number] => {
      const aspect = Math.max(1, canvas.width) / Math.max(1, canvas.height);
      if (aspect >= 1) return [Math.max(8, Math.round(base * aspect)), base];
      return [base, Math.max(8, Math.round(base / aspect))];
    };

    const disposeSimulation = () => {
      if (velocity) {
        deleteFBO(velocity.read);
        deleteFBO(velocity.write);
      }
      if (dye) {
        deleteFBO(dye.read);
        deleteFBO(dye.write);
      }
      deleteFBO(divergence);
      deleteFBO(curl);
      if (pressure) {
        deleteFBO(pressure.read);
        deleteFBO(pressure.write);
      }
      velocity = null;
      dye = null;
      divergence = null;
      curl = null;
      pressure = null;
    };

    const initSimulation = (): boolean => {
      disposeSimulation();
      const simBase = isSmallScreen() ? 64 : 104;
      const dyeBase = isSmallScreen() ? 256 : 448;
      [simWidth, simHeight] = getResolution(simBase);
      [dyeWidth, dyeHeight] = getResolution(dyeBase);

      velocity = createDoubleFBO(simWidth, simHeight, gl.LINEAR);
      dye = createDoubleFBO(dyeWidth, dyeHeight, gl.LINEAR);
      divergence = createFBO(simWidth, simHeight, gl.NEAREST);
      curl = createFBO(simWidth, simHeight, gl.NEAREST);
      pressure = createDoubleFBO(simWidth, simHeight, gl.NEAREST);

      return Boolean(velocity && dye && divergence && curl && pressure);
    };

    const resizeCanvas = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = Math.max(1, canvas.clientWidth);
      const height = Math.max(1, canvas.clientHeight);
      const maxWidth = isSmallScreen() ? 720 : 1280;
      const scale = Math.min(dpr, maxWidth / width, 1.5);
      const nextWidth = Math.max(2, Math.round(width * scale));
      const nextHeight = Math.max(2, Math.round(height * scale));
      if (canvas.width === nextWidth && canvas.height === nextHeight && dye) return;
      canvas.width = nextWidth;
      canvas.height = nextHeight;
      initSimulation();
    };

    const splat = (item: Splat) => {
      if (!velocity || !dye) return;
      const aspect = canvas.width / Math.max(1, canvas.height);

      // Velocity impulse.
      gl.useProgram(p.splat.program);
      gl.uniform1i(p.splat.uniforms.uTarget, velocity.read.attach(0));
      gl.uniform1f(p.splat.uniforms.aspectRatio, aspect);
      gl.uniform3f(p.splat.uniforms.color, item.dx, item.dy, 0);
      gl.uniform2f(p.splat.uniforms.point, item.x, item.y);
      gl.uniform1f(p.splat.uniforms.radius, item.radius);
      blit(velocity.write);
      velocity.swap();

      // Dye colour.
      gl.uniform1i(p.splat.uniforms.uTarget, dye.read.attach(0));
      gl.uniform3f(p.splat.uniforms.color, item.color[0], item.color[1], item.color[2]);
      blit(dye.write);
      dye.swap();
    };

    const addSplat = (
      x: number,
      y: number,
      dx: number,
      dy: number,
      amount: number,
      radius: number,
      colorOverride?: [number, number, number],
    ) => {
      const palette = PALETTES[themeRef.current].colors;
      const pointer = pointerRef.current;
      if (!colorOverride) pointer.colorIndex = (pointer.colorIndex + 1) % palette.length;
      const color = colorOverride ?? palette[pointer.colorIndex];
      splats.push({
        x,
        y,
        dx,
        dy,
        color: [color[0] * amount, color[1] * amount, color[2] * amount],
        radius,
      });
    };

    const splats: Splat[] = [];

    let rafId = 0;
    let lastTime = performance.now();
    let activeUntil = 0;
    let disposed = false;

    const stepSimulation = (dt: number) => {
      if (!velocity || !dye || !divergence || !curl || !pressure) return;

      gl.disable(gl.BLEND);

      // Curl.
      gl.useProgram(p.curl.program);
      gl.uniform2f(p.curl.uniforms.uTexel, velocity.read.texelSizeX, velocity.read.texelSizeY);
      gl.uniform1i(p.curl.uniforms.uVelocity, velocity.read.attach(0));
      blit(curl);

      // Vorticity confinement.
      gl.useProgram(p.vorticity.program);
      gl.uniform2f(p.vorticity.uniforms.uTexel, velocity.read.texelSizeX, velocity.read.texelSizeY);
      gl.uniform1i(p.vorticity.uniforms.uVelocity, velocity.read.attach(0));
      gl.uniform1i(p.vorticity.uniforms.uCurl, curl.attach(1));
      gl.uniform1f(p.vorticity.uniforms.curl, isSmallScreen() ? 14 : 22);
      gl.uniform1f(p.vorticity.uniforms.dt, dt);
      blit(velocity.write);
      velocity.swap();

      // Divergence.
      gl.useProgram(p.divergence.program);
      gl.uniform2f(p.divergence.uniforms.uTexel, velocity.read.texelSizeX, velocity.read.texelSizeY);
      gl.uniform1i(p.divergence.uniforms.uVelocity, velocity.read.attach(0));
      blit(divergence);

      // Pressure decay.
      gl.useProgram(p.clear.program);
      gl.uniform1i(p.clear.uniforms.uTexture, pressure.read.attach(0));
      gl.uniform1f(p.clear.uniforms.value, 0.8);
      blit(pressure.write);
      pressure.swap();

      // Jacobi pressure solve.
      gl.useProgram(p.pressure.program);
      gl.uniform2f(p.pressure.uniforms.uTexel, velocity.read.texelSizeX, velocity.read.texelSizeY);
      gl.uniform1i(p.pressure.uniforms.uDivergence, divergence.attach(0));
      for (let i = 0; i < pressureIterations(); i += 1) {
        gl.uniform1i(p.pressure.uniforms.uPressure, pressure.read.attach(1));
        blit(pressure.write);
        pressure.swap();
      }

      // Project velocity.
      gl.useProgram(p.gradientSubtract.program);
      gl.uniform2f(
        p.gradientSubtract.uniforms.uTexel,
        velocity.read.texelSizeX,
        velocity.read.texelSizeY,
      );
      gl.uniform1i(p.gradientSubtract.uniforms.uPressure, pressure.read.attach(0));
      gl.uniform1i(p.gradientSubtract.uniforms.uVelocity, velocity.read.attach(1));
      blit(velocity.write);
      velocity.swap();

      // Advect velocity.
      gl.useProgram(p.advection.program);
      gl.uniform2f(p.advection.uniforms.uVelTexel, velocity.read.texelSizeX, velocity.read.texelSizeY);
      gl.uniform1i(p.advection.uniforms.uVelocity, velocity.read.attach(0));
      gl.uniform1i(p.advection.uniforms.uSource, velocity.read.attach(0));
      gl.uniform1f(p.advection.uniforms.dt, dt);
      gl.uniform1f(p.advection.uniforms.dissipation, 0.32);
      blit(velocity.write);
      velocity.swap();

      // Advect dye.
      gl.uniform1i(p.advection.uniforms.uVelocity, velocity.read.attach(0));
      gl.uniform1i(p.advection.uniforms.uSource, dye.read.attach(1));
      gl.uniform1f(p.advection.uniforms.dissipation, 0.36);
      blit(dye.write);
      dye.swap();
    };

    const render = () => {
      if (!dye) return;
      gl.disable(gl.BLEND);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(p.display.program);
      gl.uniform1i(p.display.uniforms.uTexture, dye.read.attach(0));
      gl.uniform1f(p.display.uniforms.uOpacity, PALETTES[themeRef.current].opacity);
      blit(null);
    };

    const drawFrame = (now: number) => {
      if (disposed || contextLost) return;
      rafId = 0;
      if (document.hidden) return;

      const dt = Math.min(0.0166667, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      if (splats.length > 0) {
        const pending = splats.splice(0, splats.length);
        for (const item of pending) splat(item);
      }

      stepSimulation(dt);
      render();

      if (now < activeUntil) {
        rafId = requestAnimationFrame(drawFrame);
      } else {
        // Clear once idle so no stale tint stays on screen.
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
      }
    };

    const wake = (duration = 4200) => {
      activeUntil = Math.max(activeUntil, performance.now() + duration);
      if (!rafId && !disposed) {
        lastTime = performance.now();
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return;
      const pointer = pointerRef.current;
      const x = event.clientX / Math.max(1, window.innerWidth);
      const y = 1 - event.clientY / Math.max(1, window.innerHeight);
      if (!pointer.hasLast) {
        pointer.x = x;
        pointer.y = y;
        pointer.hasLast = true;
        return;
      }
      let dx = x - pointer.x;
      let dy = y - pointer.y;
      pointer.x = x;
      pointer.y = y;
      if (Math.abs(dx) < 0.0004 && Math.abs(dy) < 0.0004) return;
      const limit = 0.06;
      dx = Math.max(-limit, Math.min(limit, dx));
      dy = Math.max(-limit, Math.min(limit, dy));
      addSplat(x, y, dx * 6000, dy * 6000, 0.72, 0.0016);
      wake();
    };

    const onPointerDown = (event: PointerEvent) => {
      if (event.pointerType === 'touch' || event.button !== 0) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest('input, textarea, select')) return;
      const x = event.clientX / Math.max(1, window.innerWidth);
      const y = 1 - event.clientY / Math.max(1, window.innerHeight);
      pointerRef.current.x = x;
      pointerRef.current.y = y;
      pointerRef.current.hasLast = true;
      addSplat(x, y, 0, 0, 1.05, 0.0042);
      wake(5000);
    };

    const onVisibility = () => {
      if (document.hidden) {
        if (rafId) cancelAnimationFrame(rafId);
        rafId = 0;
      } else if (performance.now() < activeUntil) {
        wake(Math.max(1200, activeUntil - performance.now()));
      }
    };

    let contextLost = false;
    const onContextLost = (event: Event) => {
      event.preventDefault();
      contextLost = true;
      if (rafId) cancelAnimationFrame(rafId);
      rafId = 0;
      canvas.style.display = 'none';
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    document.addEventListener('visibilitychange', onVisibility);
    canvas.addEventListener('webglcontextlost', onContextLost);

    resizeCanvas();
    const resizeObserver = new ResizeObserver(() => {
      resizeCanvas();
    });
    resizeObserver.observe(canvas);

    // The canvas starts fully transparent. Dye only appears after real pointer
    // movement or a tap, so the theme background stays clean on its own.

    return () => {
      disposed = true;
      if (rafId) cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('visibilitychange', onVisibility);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      disposeSimulation();
      gl.deleteBuffer(quadBuffer);
      gl.deleteBuffer(indexBuffer);
      for (const program of Object.values(p)) {
        gl.deleteProgram(program.program);
      }
      canvas.remove();
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    };
  }, []);

  return <div ref={containerRef} className="fluid-canvas" aria-hidden="true" />;
}
