'use client';

import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowUpRight, MoveVertical } from 'lucide-react';
import type { GitHubRepo } from '@/lib/types';
import { formatDate, formatNumber } from '@/lib/format';
import { languageColor } from '@/lib/language-colors';
import { useTheme, type Theme } from '@/components/providers/ThemeProvider';
import { SpiralStatic } from '@/components/SpiralFallback';

const CARD_WIDTH = 3.9;
const CARD_HEIGHT = CARD_WIDTH * 0.625;
const CARD_PAD = 56;
const TEX_W = 1024;
const TEX_H = 640;
const SPIN = Math.PI * 2.4;
const SPACING = 1.36;
const FOV = 38;

interface SpiralCard {
  index: number;
  mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  canvas: HTMLCanvasElement;
  texture: THREE.CanvasTexture;
  baseAngle: number;
  image: HTMLImageElement | null;
  imageFailed: boolean;
}

interface PulseSet {
  points: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>;
  positions: Float32Array;
  attribute: THREE.BufferAttribute;
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function trimToWidth(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let trimmed = text;
  while (trimmed.length > 1 && ctx.measureText(`${trimmed}…`).width > maxWidth) {
    trimmed = trimmed.slice(0, -1);
  }
  return `${trimmed.trimEnd()}…`;
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const rawWords = text.replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  if (rawWords.length === 0) return [];

  // Break over-long tokens (for example hyphenated repository names) across
  // lines by character instead of cutting them with an ellipsis.
  const words: string[] = [];
  for (const word of rawWords) {
    if (ctx.measureText(word).width <= maxWidth) {
      words.push(word);
      continue;
    }
    // Hyphenated names read best when the break falls after the hyphen.
    const hyphenParts = word.split(/(?<=-)/).filter(Boolean);
    if (
      hyphenParts.length > 1 &&
      hyphenParts.every((part) => ctx.measureText(part).width <= maxWidth)
    ) {
      words.push(...hyphenParts);
      continue;
    }
    let chunk = '';
    for (const char of word) {
      const candidate = chunk + char;
      if (chunk && ctx.measureText(candidate).width > maxWidth) {
        words.push(chunk);
        chunk = char;
      } else {
        chunk = candidate;
      }
    }
    if (chunk) words.push(chunk);
  }

  const lines: string[] = [];
  let current = '';

  for (let i = 0; i < words.length; i += 1) {
    const candidate = current ? `${current} ${words[i]}` : words[i];
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
      continue;
    }
    if (current) {
      lines.push(current);
      current = words[i];
      if (lines.length === maxLines) break;
    } else {
      lines.push(trimToWidth(ctx, words[i], maxWidth));
      current = '';
      if (lines.length === maxLines) break;
    }
  }

  if (lines.length < maxLines && current) {
    lines.push(current);
  } else if (lines.length === maxLines) {
    const consumed = lines.join(' ');
    if (consumed.length < text.replace(/\s+/g, ' ').trim().length) {
      lines[maxLines - 1] = trimToWidth(ctx, `${lines[maxLines - 1]} …`, maxWidth);
    }
  }

  return lines.slice(0, maxLines).map((line) => trimToWidth(ctx, line, maxWidth));
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((char) => char + char)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const value = Number.parseInt(full, 16);
  const r = (value >> 16) & 255;
  const g = (value >> 8) & 255;
  const b = value & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function drawImageCover(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
) {
  ctx.save();
  roundRect(ctx, x, y, w, h, radius);
  ctx.clip();
  const iw = image.naturalWidth || image.width || 1200;
  const ih = image.naturalHeight || image.height || 630;
  const scale = Math.max(w / iw, h / ih);
  const dw = iw * scale;
  const dh = ih * scale;
  ctx.drawImage(image, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
  // Soft vignette keeps overlaid focus on the picture without hiding it.
  const shade = ctx.createLinearGradient(x, y + h * 0.6, x, y + h);
  shade.addColorStop(0, 'rgba(10, 8, 26, 0)');
  shade.addColorStop(1, 'rgba(10, 8, 26, 0.22)');
  ctx.fillStyle = shade;
  ctx.fillRect(x, y + h * 0.6, w, h * 0.4);
  ctx.restore();
}

function drawCardFace(
  canvas: HTMLCanvasElement,
  repo: GitHubRepo,
  index: number,
  total: number,
  theme: Theme,
  image: HTMLImageElement | null,
  imageFailed: boolean,
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, TEX_W, TEX_H);

  const dark = theme === 'dark';
  const langColor = languageColor(repo.language);
  const x = CARD_PAD - 20;
  const y = CARD_PAD - 20;
  const w = TEX_W - x * 2;
  const h = TEX_H - y * 2;
  const radius = 58;

  const textColor = dark ? '#faf8ff' : '#1b1636';
  const softColor = dark ? '#e2dcf4' : '#443c60';
  const mutedColor = dark ? '#c2bbdd' : '#5f577a';
  const accentColor = dark ? '#e2d6ff' : '#4325d4';
  const chipFill = dark ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.64)';
  const chipBorder = dark ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.9)';
  const borderColor = dark ? 'rgba(255,255,255,0.26)' : 'rgba(255,255,255,0.94)';

  // Shadow + translucent glass card base.
  ctx.save();
  ctx.shadowColor = dark ? 'rgba(0,0,0,0.55)' : 'rgba(52,28,112,0.3)';
  ctx.shadowBlur = 34;
  ctx.shadowOffsetY = 14;
  roundRect(ctx, x, y, w, h, radius);
  const baseGradient = ctx.createLinearGradient(x, y, x + w, y + h);
  if (dark) {
    baseGradient.addColorStop(0, 'rgba(30, 27, 66, 0.96)');
    baseGradient.addColorStop(0.52, 'rgba(16, 15, 38, 0.95)');
    baseGradient.addColorStop(1, 'rgba(26, 21, 61, 0.93)');
  } else {
    baseGradient.addColorStop(0, 'rgba(255,255,255,0.95)');
    baseGradient.addColorStop(0.55, 'rgba(250,247,255,0.92)');
    baseGradient.addColorStop(1, 'rgba(241,235,255,0.9)');
  }
  ctx.fillStyle = baseGradient;
  ctx.fill();
  ctx.restore();

  // Inner decorative glow clipped to the card.
  ctx.save();
  roundRect(ctx, x, y, w, h, radius);
  ctx.clip();

  const glowA = ctx.createRadialGradient(
    x + w * 0.9,
    y + h * 0.06,
    10,
    x + w * 0.9,
    y + h * 0.06,
    w * 0.62,
  );
  glowA.addColorStop(0, hexToRgba(langColor, dark ? 0.38 : 0.26));
  glowA.addColorStop(1, hexToRgba(langColor, 0));
  ctx.fillStyle = glowA;
  ctx.fillRect(x, y, w, h);

  const glowB = ctx.createRadialGradient(
    x + w * 0.05,
    y + h * 0.96,
    10,
    x + w * 0.05,
    y + h * 0.96,
    w * 0.55,
  );
  glowB.addColorStop(0, dark ? 'rgba(150,110,255,0.28)' : 'rgba(255,145,120,0.22)');
  glowB.addColorStop(1, 'rgba(139,92,246,0)');
  ctx.fillStyle = glowB;
  ctx.fillRect(x, y, w, h);

  const sheen = ctx.createLinearGradient(x, y, x + w * 0.7, y + h);
  sheen.addColorStop(0, dark ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.5)');
  sheen.addColorStop(0.32, 'rgba(255,255,255,0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(x, y, w, h);
  ctx.restore();

  // Hairline border + top highlight.
  roundRect(ctx, x + 1.5, y + 1.5, w - 3, h - 3, radius - 1.5);
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 3;
  ctx.stroke();
  const innerStroke = ctx.createLinearGradient(x, y, x, y + 170);
  innerStroke.addColorStop(0, dark ? 'rgba(255,255,255,0.44)' : 'rgba(255,255,255,0.98)');
  innerStroke.addColorStop(1, 'rgba(255,255,255,0)');
  roundRect(ctx, x + 8, y + 8, w - 16, h - 16, radius - 8);
  ctx.strokeStyle = innerStroke;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Layout columns.
  const insetX = x + 40;
  const insetY = y + 40;
  const imgX = insetX;
  const imgY = insetY;
  const imgW = 432;
  const imgH = 286;
  const imgRadius = 26;
  const colX = imgX + imgW + 34;
  const colRight = x + w - 40;
  const colW = colRight - colX;

  // Picture frame: the first verified README picture of this repository.
  roundRect(ctx, imgX, imgY, imgW, imgH, imgRadius);
  ctx.fillStyle = dark ? 'rgba(244, 241, 252, 0.97)' : 'rgba(255, 255, 255, 0.94)';
  ctx.fill();

  if (image) {
    drawImageCover(ctx, image, imgX, imgY, imgW, imgH, imgRadius);
  } else {
    const placeholder = ctx.createLinearGradient(imgX, imgY, imgX + imgW, imgY + imgH);
    placeholder.addColorStop(0, dark ? `rgba(70, 58, 140, 0.9)` : hexToRgba(langColor, 0.28));
    placeholder.addColorStop(1, dark ? `rgba(28, 46, 86, 0.9)` : hexToRgba(langColor, 0.1));
    ctx.save();
    roundRect(ctx, imgX, imgY, imgW, imgH, imgRadius);
    ctx.clip();
    ctx.fillStyle = placeholder;
    ctx.fillRect(imgX, imgY, imgW, imgH);
    ctx.fillStyle = dark ? 'rgba(250,248,255,0.9)' : '#2b2250';
    ctx.font = '600 24px "DM Sans", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      imageFailed ? 'Picture could not be loaded' : 'Loading repository picture…',
      imgX + imgW / 2,
      imgY + imgH / 2,
    );
    ctx.restore();
  }

  // Frame hairline.
  roundRect(ctx, imgX + 1, imgY + 1, imgW - 2, imgH - 2, imgRadius - 1);
  ctx.strokeStyle = dark ? 'rgba(255,255,255,0.28)' : 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Caption: states what the picture is, using the repository's own alt text.
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  const labelY = imgY + imgH + 34;
  ctx.font = '600 17px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillStyle = mutedColor;
  ctx.fillText('IN THE PICTURE', imgX + 3, labelY);

  const caption = repo.images[0]?.caption || 'Picture from the repository README';
  ctx.font = '500 22px "DM Sans", system-ui, sans-serif';
  ctx.fillStyle = softColor;
  const captionLines = wrapLines(
    ctx,
    imageFailed ? 'The repository picture could not be loaded.' : caption,
    imgW - 6,
    3,
  );
  captionLines.forEach((line, lineIndex) => {
    ctx.fillText(line, imgX + 3, labelY + 32 + lineIndex * 30);
  });

  // Top row: featured index + language pill.
  ctx.font = '600 18px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillStyle = mutedColor;
  ctx.textAlign = 'left';
  const topBaseline = y + 63;
  ctx.fillText(
    `FEATURED · ${String(index + 1).padStart(2, '0')}/${String(total).padStart(2, '0')}`,
    colX,
    topBaseline,
  );

  const langLabel = repo.language ?? 'No language';
  ctx.font = '600 19px "DM Sans", system-ui, sans-serif';
  const pillH = 38;
  const pillW = Math.min(colW, ctx.measureText(langLabel).width + 55);
  const pillX = colRight - pillW;
  const pillY = y + 40;
  roundRect(ctx, pillX, pillY, pillW, pillH, pillH / 2);
  ctx.fillStyle = chipFill;
  ctx.fill();
  ctx.strokeStyle = chipBorder;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(pillX + 20, pillY + pillH / 2, 6.5, 0, Math.PI * 2);
  ctx.fillStyle = langColor;
  ctx.fill();
  ctx.fillStyle = softColor;
  ctx.fillText(trimToWidth(ctx, langLabel, pillW - 46), pillX + 34, pillY + 27);

  // Repository name.
  ctx.font = '700 50px "Sora", "DM Sans", system-ui, sans-serif';
  ctx.fillStyle = textColor;
  ctx.textAlign = 'left';
  const titleLines = wrapLines(ctx, repo.name, colW, 2);
  const titleStart = y + 132;
  titleLines.forEach((line, lineIndex) => {
    ctx.fillText(line, colX, titleStart + lineIndex * 55);
  });

  // Description (up to four lines).
  ctx.font = '400 22px "DM Sans", system-ui, sans-serif';
  ctx.fillStyle = softColor;
  const descLines = wrapLines(
    ctx,
    repo.description || 'No description provided.',
    colW,
    4,
  );
  const descStart = titleStart + titleLines.length * 55 + 8;
  descLines.forEach((line, lineIndex) => {
    ctx.fillText(line, colX, descStart + lineIndex * 30);
  });

  // Footer: real star count and last update date.
  const footerLineY = y + h - 92;
  const divider = ctx.createLinearGradient(colX, 0, colRight, 0);
  divider.addColorStop(0, dark ? 'rgba(255,255,255,0.28)' : 'rgba(50,32,100,0.18)');
  divider.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = divider;
  ctx.fillRect(colX, footerLineY, colW, 2);

  const footerBaseline = y + h - 42;
  ctx.font = '600 21px "DM Sans", system-ui, sans-serif';
  ctx.fillStyle = textColor;
  ctx.textAlign = 'left';
  const starsLabel = `★ ${formatNumber(repo.stargazers_count)}`;
  ctx.fillText(starsLabel, colX, footerBaseline);
  const starsWidth = ctx.measureText(starsLabel).width;

  ctx.fillStyle = softColor;
  ctx.font = '500 20px "DM Sans", system-ui, sans-serif';
  const updatedLabel = `Updated ${formatDate(repo.pushed_at || repo.updated_at)}`;
  ctx.fillText(
    trimToWidth(ctx, updatedLabel, colW - starsWidth - 22),
    colX + starsWidth + 18,
    footerBaseline,
  );

  // Bottom-left call to action under the picture caption.
  ctx.font = '700 20px "Sora", "DM Sans", system-ui, sans-serif';
  ctx.fillStyle = accentColor;
  ctx.textAlign = 'left';
  ctx.fillText('Open this repository ↗', imgX + 3, y + h - 42);
}

function makeGlowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    gradient.addColorStop(0, 'rgba(255,255,255,1)');
    gradient.addColorStop(0.22, 'rgba(255,255,255,0.92)');
    gradient.addColorStop(0.55, 'rgba(255,255,255,0.28)');
    gradient.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 64, 64);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

function createPulseSet(
  count: number,
  colors: string[],
  size: number,
  glow: THREE.Texture,
  blending: THREE.Blending,
): PulseSet {
  const geometry = new THREE.BufferGeometry();
  const positions = new Float32Array(count * 3);
  const colorValues = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    const color = new THREE.Color(colors[i % colors.length]);
    colorValues[i * 3] = color.r;
    colorValues[i * 3 + 1] = color.g;
    colorValues[i * 3 + 2] = color.b;
  }
  const attribute = new THREE.BufferAttribute(positions, 3);
  attribute.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('position', attribute);
  geometry.setAttribute('color', new THREE.BufferAttribute(colorValues, 3));

  const material = new THREE.PointsMaterial({
    map: glow,
    size,
    sizeAttenuation: true,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    vertexColors: true,
    blending,
    opacity: 0.95,
    alphaTest: 0.01,
    toneMapped: false,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.renderOrder = 6;
  return { points, positions, attribute };
}

function disposeSceneResources(scene: THREE.Scene) {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  scene.traverse((object) => {
    const renderable = object as THREE.Mesh;
    if (renderable.geometry) geometries.add(renderable.geometry);
    if (renderable.material) {
      if (Array.isArray(renderable.material)) {
        renderable.material.forEach((item) => materials.add(item));
      } else {
        materials.add(renderable.material);
      }
    }
  });
  geometries.forEach((geometry) => geometry.dispose());
  materials.forEach((material) => material.dispose());
}

interface SpiralSceneProps {
  repos: GitHubRepo[];
  totalRepos: number;
  skippedCount: number;
}

export function SpiralScene({ repos, totalRepos, skippedCount }: SpiralSceneProps) {
  const { theme } = useTheme();
  const themeRef = useRef(theme);
  const redrawAllRef = useRef<(() => void) | null>(null);
  const sectionRef = useRef<HTMLElement | null>(null);
  const stickyRef = useRef<HTMLDivElement | null>(null);
  const mountRef = useRef<HTMLDivElement | null>(null);
  const railFillRef = useRef<HTMLSpanElement | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [failed, setFailed] = useState(false);
  const n = repos.length;

  useEffect(() => {
    const section = sectionRef.current;
    const sticky = stickyRef.current;
    const mount = mountRef.current;
    if (!section || !sticky || !mount || n === 0) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setFailed(true);
      return;
    }

    setFailed(false);
    gsap.registerPlugin(ScrollTrigger);
    ScrollTrigger.config({ ignoreMobileResize: true });

    let disposed = false;
    let rafId = 0;
    let inView = true;
    let lastActive = -1;
    const activeTheme = themeRef.current;
    const dark = activeTheme === 'dark';

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 110);
    const helixGroup = new THREE.Group();
    const guideGroup = new THREE.Group();
    const cardsGroup = new THREE.Group();
    helixGroup.add(guideGroup);
    helixGroup.add(cardsGroup);
    scene.add(helixGroup);

    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.className = 'spiral-webgl';
    mount.appendChild(renderer.domElement);

    const glowTexture = makeGlowTexture();
    const pulseHex = dark
      ? ['#e4d8ff', '#8fe4ff', '#ffb4a2', '#ffe3a3']
      : ['#4b2bdb', '#0b84a3', '#e0503a', '#9b4b00'];
    const blending = dark ? THREE.AdditiveBlending : THREE.NormalBlending;

    let radius = 4;
    const pendingImages: HTMLImageElement[] = [];

    const redrawCard = (card: SpiralCard) => {
      drawCardFace(
        card.canvas,
        repos[card.index],
        card.index,
        n,
        themeRef.current,
        card.image,
        card.imageFailed,
      );
      card.texture.needsUpdate = true;
    };

    const cards: SpiralCard[] = repos.map((repo, index) => {
      const canvas = document.createElement('canvas');
      canvas.width = TEX_W;
      canvas.height = TEX_H;
      const texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
      const geometry = new THREE.PlaneGeometry(CARD_WIDTH, CARD_HEIGHT);
      const material = new THREE.MeshBasicMaterial({
        map: texture,
        transparent: true,
        depthWrite: false,
        side: THREE.FrontSide,
        toneMapped: false,
      });
      const mesh = new THREE.Mesh(geometry, material);
      mesh.renderOrder = 2 + index;
      const baseAngle = Math.PI / 2 + SPIN * (n > 1 ? index / (n - 1) : 0.5);
      cardsGroup.add(mesh);
      const card: SpiralCard = {
        index,
        mesh,
        canvas,
        texture,
        baseAngle,
        image: null,
        imageFailed: false,
      };
      drawCardFace(canvas, repo, index, n, themeRef.current, null, false);

      const firstPicture = repo.images[0];
      if (firstPicture) {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.decoding = 'async';
        img.onload = () => {
          if (disposed) return;
          card.image = img;
          card.imageFailed = false;
          redrawCard(card);
        };
        img.onerror = () => {
          if (disposed) return;
          card.image = null;
          card.imageFailed = true;
          redrawCard(card);
        };
        img.src = firstPicture.url;
        pendingImages.push(img);
      } else {
        card.imageFailed = true;
        drawCardFace(canvas, repo, index, n, themeRef.current, null, true);
      }

      return card;
    });

    // ---------------------------------------------------------------------
    // Tiny pulses: from the centre of the helix out to every card.
    // ---------------------------------------------------------------------
    const perCardPulses = 2;
    const cardPulseCount = Math.max(1, n * perCardPulses);
    const cardPulseSet = createPulseSet(cardPulseCount, pulseHex, 0.18, glowTexture, blending);
    cardPulseSet.points.renderOrder = 5000;
    helixGroup.add(cardPulseSet.points);
    const cardPulses = Array.from({ length: cardPulseCount }, (_, i) => ({
      offset: Math.random(),
      speed: 0.26 + (i % 3) * 0.08,
      card: n > 0 ? i % n : 0,
      lane: i % perCardPulses,
    }));

    // ---------------------------------------------------------------------
    // Helix guide: thin tube + rings + dust particles around the orbit.
    // ---------------------------------------------------------------------
    const guideMaterial = new THREE.MeshBasicMaterial({
      color: dark ? 0xc7b6ff : 0x5435df,
      transparent: true,
      opacity: dark ? 0.3 : 0.22,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const ringMaterial = new THREE.MeshBasicMaterial({
      color: dark ? 0xa898ff : 0x6e52ee,
      transparent: true,
      opacity: dark ? 0.18 : 0.12,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const particleMaterial = new THREE.PointsMaterial({
      color: dark ? 0xf0e9ff : 0x6e52ee,
      size: dark ? 0.045 : 0.036,
      transparent: true,
      opacity: dark ? 0.72 : 0.5,
      depthWrite: false,
      sizeAttenuation: true,
    });

    const disposeGuideGroup = () => {
      const children = [...guideGroup.children];
      for (const child of children) {
        guideGroup.remove(child);
        if (
          child instanceof THREE.Mesh ||
          child instanceof THREE.Points ||
          child instanceof THREE.Line
        ) {
          child.geometry.dispose();
        }
      }
    };

    const rebuildGuides = () => {
      disposeGuideGroup();

      const points: THREE.Vector3[] = [];
      const steps = n * 12;
      for (let s = -12; s <= steps + 12; s += 1) {
        const k = s / 12;
        const p = n > 1 ? k / (n - 1) : 0.5;
        const angle = Math.PI / 2 + SPIN * p;
        points.push(
          new THREE.Vector3(Math.cos(angle) * radius, -k * SPACING, Math.sin(angle) * radius),
        );
      }
      const curve = new THREE.CatmullRomCurve3(points, false, 'catmullrom', 0.5);
      const tubeGeometry = new THREE.TubeGeometry(curve, 240, 0.026, 6, false);
      const tube = new THREE.Mesh(tubeGeometry, guideMaterial);
      tube.renderOrder = -2;
      guideGroup.add(tube);

      for (let i = 0; i < n; i += 1) {
        const ringGeometry = new THREE.TorusGeometry(radius + 0.22, 0.008, 6, 96);
        const ring = new THREE.Mesh(ringGeometry, ringMaterial);
        ring.rotation.x = Math.PI / 2;
        ring.position.y = -i * SPACING;
        ring.renderOrder = -1;
        guideGroup.add(ring);
      }

      const particleCount = window.innerWidth < 700 ? 72 : 150;
      const positions = new Float32Array(particleCount * 3);
      for (let i = 0; i < particleCount; i += 1) {
        const angle = Math.random() * Math.PI * 2;
        const r = radius * (0.35 + Math.random() * 1.25);
        const yPos = Math.random() * (n + 1) * SPACING * -1 + SPACING;
        positions[i * 3] = Math.cos(angle) * r;
        positions[i * 3 + 1] = yPos;
        positions[i * 3 + 2] = Math.sin(angle) * r;
      }
      const particleGeometry = new THREE.BufferGeometry();
      particleGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      const particles = new THREE.Points(particleGeometry, particleMaterial);
      guideGroup.add(particles);
    };

    const layout = () => {
      const width = Math.max(1, mount.clientWidth);
      const height = Math.max(1, mount.clientHeight);
      const small = width < 640;

      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, small ? 1.3 : 1.75));
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();

      radius = small ? 2.8 : width < 1024 ? 3.4 : 4.0;
      const halfWidth = (CARD_WIDTH / 2) * 1.08;
      const fitDistance =
        halfWidth / (Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * camera.aspect);
      const distance = Math.max(small ? 7.8 : 6.9, fitDistance);
      camera.position.set(0, 0, radius + distance);
      camera.lookAt(0, 0, 0);

      for (const card of cards) {
        card.mesh.position.set(
          Math.cos(card.baseAngle) * radius,
          -card.index * SPACING,
          Math.sin(card.baseAngle) * radius,
        );
        card.mesh.rotation.y = Math.PI / 2 - card.baseAngle;
      }

      rebuildGuides();
    };

    const scrollState = { progress: 0 };
    let ctx: gsap.Context | null = null;

    const writePoint = (positions: Float32Array, index: number, x: number, y: number, z: number) => {
      positions[index * 3] = x;
      positions[index * 3 + 1] = y;
      positions[index * 3 + 2] = z;
    };

    const updatePulses = (time: number) => {
      // Pulses leaving the centre and entering each repository card.
      cardPulses.forEach((pulse, i) => {
        const card = cards[pulse.card];
        if (!card) return;
        const t = ((pulse.offset + time * pulse.speed) % 1 + 1) % 1;
        const angle = card.baseAngle;
        const cardX = Math.cos(angle) * radius;
        const cardZ = Math.sin(angle) * radius;
        const cardY = -card.index * SPACING;
        const startR = 0.42;
        const startX = Math.cos(angle) * startR;
        const startZ = Math.sin(angle) * startR;
        const laneAngle = angle - (pulse.lane === 0 ? 0.55 : 0.9);
        const ctrlR = radius * (pulse.lane === 0 ? 0.64 : 0.5);
        const ctrlX = Math.cos(laneAngle) * ctrlR;
        const ctrlZ = Math.sin(laneAngle) * ctrlR;
        const ctrlY = cardY + 0.42 + pulse.lane * 0.22;
        const u = 1 - t;
        const x = u * u * startX + 2 * u * t * ctrlX + t * t * cardX;
        const z = u * u * startZ + 2 * u * t * ctrlZ + t * t * cardZ;
        const y = u * u * cardY + 2 * u * t * ctrlY + t * t * cardY;
        writePoint(cardPulseSet.positions, i, x, y, z);
      });
      cardPulseSet.attribute.needsUpdate = true;
    };

    const renderFrame = (now: number) => {
      rafId = 0;
      if (disposed || !inView || document.hidden) return;

      const progress = Math.max(0, Math.min(1, scrollState.progress));
      // Positive rotation moves card i to the front when progress = i / (n - 1).
      const spin = SPIN * progress;
      helixGroup.rotation.y = spin;
      helixGroup.position.y = progress * (n - 1) * SPACING;

      const activeFloat = progress * (n - 1);
      for (const card of cards) {
        const focus = Math.max(0, 1 - Math.abs(activeFloat - card.index));
        card.mesh.scale.setScalar(1 + focus * 0.06);
        // Draw farther cards first so the front card and its caption stay on top.
        const worldZ = Math.sin(card.baseAngle - spin) * radius;
        card.mesh.renderOrder = 10 + Math.round((worldZ + radius) * 100);
      }

      // Very quiet camera drift keeps the scene alive without moving the card path.
      const drift = (window.innerWidth < 700 ? 0.08 : 0.16) * Math.sin(now * 0.00024);
      camera.position.x = drift;
      camera.lookAt(0, 0, 0);

      updatePulses(now * 0.001);

      if (railFillRef.current) {
        railFillRef.current.style.transform = `scaleY(${progress.toFixed(4)})`;
      }

      const nextActive = Math.max(0, Math.min(n - 1, Math.round(activeFloat)));
      if (nextActive !== lastActive) {
        lastActive = nextActive;
        setActiveIndex(nextActive);
      }

      renderer.render(scene, camera);
      rafId = requestAnimationFrame(renderFrame);
    };

    const startLoop = () => {
      if (!rafId && !disposed && inView && !document.hidden) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    const stopLoop = () => {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = 0;
    };

    layout();

    // Linear scroll mapping: card i sits exactly at the front centre when
    // progress = i / (n - 1), so every repository reaches the centre in order.
    ctx = gsap.context(() => {
      gsap.to(scrollState, {
        progress: 1,
        ease: 'none',
        scrollTrigger: {
          trigger: section,
          start: 'top top',
          end: 'bottom bottom',
          scrub: 0.5,
          invalidateOnRefresh: true,
        },
      });
    }, section);

    ScrollTrigger.refresh();

    let resizeRaf = 0;
    const onResize = () => {
      if (resizeRaf) cancelAnimationFrame(resizeRaf);
      resizeRaf = requestAnimationFrame(() => {
        resizeRaf = 0;
        if (disposed) return;
        layout();
        ScrollTrigger.refresh();
        startLoop();
      });
    };

    const resizeObserver = new ResizeObserver(onResize);
    resizeObserver.observe(mount);

    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        inView = Boolean(entries[0]?.isIntersecting);
        if (inView) startLoop();
      },
      { threshold: 0.02 },
    );
    intersectionObserver.observe(section);

    const onVisibility = () => {
      if (document.hidden) stopLoop();
      else startLoop();
    };
    document.addEventListener('visibilitychange', onVisibility);

    const onContextLost = (event: Event) => {
      event.preventDefault();
      stopLoop();
      setFailed(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    // Redraw card textures when the theme changes without rebuilding the scene.
    redrawAllRef.current = () => {
      for (const card of cards) {
        redrawCard(card);
      }
    };

    // Redraw card textures once the display fonts have arrived.
    document.fonts?.ready
      .then(() => {
        if (disposed) return;
        for (const card of cards) {
          redrawCard(card);
        }
      })
      .catch(() => undefined);

    startLoop();

    return () => {
      disposed = true;
      redrawAllRef.current = null;
      stopLoop();
      if (resizeRaf) cancelAnimationFrame(resizeRaf);
      for (const img of pendingImages) {
        img.onload = null;
        img.onerror = null;
      }
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      ctx?.revert();
      disposeGuideGroup();
      disposeSceneResources(scene);
      glowTexture.dispose();
      for (const card of cards) {
        card.texture.dispose();
      }
      renderer.dispose();
      if (renderer.domElement.parentElement === mount) {
        mount.removeChild(renderer.domElement);
      }
      renderer.getContext().getExtension('WEBGL_lose_context')?.loseContext();
    };
  }, [n, repos]);

  useEffect(() => {
    if (themeRef.current === theme) return;
    themeRef.current = theme;
    redrawAllRef.current?.();
  }, [theme]);

  if (failed) {
    return (
      <SpiralStatic
        repos={repos}
        totalRepos={totalRepos}
        note="The interactive WebGL helix is unavailable here, so this static list is shown."
      />
    );
  }

  const activeRepo = repos[Math.min(Math.max(activeIndex, 0), n - 1)];
  const activePicture = activeRepo?.images[0];

  return (
    <section
      id="helix"
      ref={sectionRef}
      className="spiral-scroll"
      aria-labelledby="helix-title"
      // More cards need more scroll distance so every card gets time at the centre.
      style={{ height: `clamp(260dvh, ${160 + n * 24}dvh, 640dvh)` }}
    >
      <div ref={stickyRef} className="spiral-sticky">
        <div ref={mountRef} className="spiral-canvas" aria-hidden="true" />

        <div className="spiral-hud">
          <div className="spiral-hud__header container">
            <div className="spiral-hud__title-wrap">
              <span className="kicker glass-chip">04 · Scroll helix</span>
              <h2 id="helix-title" className="spiral-hud__title">
                Repositories in orbit
              </h2>
            </div>
            <p className="spiral-hud__note glass-chip">
              <MoveVertical size={14} aria-hidden="true" />
              <span>
                Scroll to spin the helix and centre each repository · {repos.length} of{' '}
                {totalRepos} public repos have pictures
                {skippedCount > 0 ? ` · ${skippedCount} without pictures skipped` : ''}
              </span>
            </p>
          </div>

          <div className="spiral-hud__footer container">
            <div className="spiral-hud__current glass">
              <span className="spiral-hud__count">
                {String(activeIndex + 1).padStart(2, '0')} / {String(n).padStart(2, '0')}
              </span>
              <div className="spiral-hud__current-text">
                <p className="spiral-hud__repo">{activeRepo.name}</p>
                {activePicture ? (
                  <p className="spiral-hud__picture">
                    {activeRepo.images.length > 1
                      ? `Picture 1/${activeRepo.images.length}`
                      : 'Picture'}
                    : {activePicture.caption}
                  </p>
                ) : null}
                <p className="spiral-hud__desc">
                  {activeRepo.description || 'No description provided.'}
                </p>
              </div>
              <a
                href={activeRepo.html_url}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn--primary btn--sm spiral-hud__open"
              >
                <span className="spiral-hud__open-long">Open on GitHub</span>
                <span className="spiral-hud__open-short">GitHub</span>
                <ArrowUpRight size={15} aria-hidden="true" />
              </a>
            </div>
          </div>

          <div className="spiral-rail" aria-hidden="true">
            <span ref={railFillRef} className="spiral-rail__fill" />
          </div>
        </div>

        <ul className="sr-only">
          {repos.map((repo) => (
            <li key={repo.id}>
              <a href={repo.html_url} target="_blank" rel="noopener noreferrer">
                {repo.name} on GitHub
              </a>
              {repo.images[0] ? (
                <span>
                  {' '}
                  — picture: {repo.images[0].caption}
                </span>
              ) : null}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
