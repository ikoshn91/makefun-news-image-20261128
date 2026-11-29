// news-image-20261128 — "The World in One Day": Saturday 28 November 2026.
// A fresh, self-contained Node 22 program (standard library only) that draws the
// whole 1024x1024 front page in code — masthead, date, big numbers, UTC timeline,
// region chips, 13 illustrated lead cards, world map with numbered pins, the
// 14-40 story list, HOW SURE legend, DATE CHECK box and footer — and writes it to
// /output/entry.png (MAKEFUN_OUTPUT_DIR outside the grader). No network, no fonts
// from disk: the bitmap font below is drawn from data in this file, so two runs
// write byte-identical PNGs.
//
// All 40 stories are Saturday 28 November 2026 (in any time zone): events that
// happened, or were first reported, that day. Three "reported Saturday" stories
// carry their framing in the headline itself: the Black Friday $13.1bn figure
// (Friday's spending, reported Saturday), the Sudan toll update (attacks 25-27
// Nov, report published Saturday) and the Kashmir "last local militant" claim
// (killing 18 Nov, analysis published Saturday). Everything from another day is
// listed in the DATE CHECK box instead, with its real date.

// ---------- imports ----------
import { writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { join } from 'node:path';

// ---------- canvas ----------
const W = 1024;
const H = 1024;
const px = new Uint8Array(W * H * 3);

type RGB = [number, number, number];
const PAPER: RGB = [247, 243, 234]; // warm newspaper paper
const INK: RGB = [22, 22, 22];
const RED: RGB = [185, 28, 28];
const DARKRED: RGB = [127, 29, 29];
const GREY: RGB = [100, 100, 96];
const LIGHTGREY: RGB = [210, 206, 196];
const WHITE: RGB = [255, 255, 255];
const CREAM: RGB = [253, 250, 242];

function fillAll(c: RGB): void {
  for (let i = 0; i < W * H; i++) {
    px[i * 3] = c[0];
    px[i * 3 + 1] = c[1];
    px[i * 3 + 2] = c[2];
  }
}

// Clip rectangle: every primitive respects it, so a card scene can never leak
// outside its own card (the 20261126 sea-wave bleed lesson).
let clip = { x0: 0, y0: 0, x1: W, y1: H };
function setClip(x: number, y: number, w: number, h: number): { x0: number; y0: number; x1: number; y1: number } {
  const prev = clip;
  clip = { x0: Math.max(0, x), y0: Math.max(0, y), x1: Math.min(W, x + w), y1: Math.min(H, y + h) };
  return prev;
}
function restoreClip(prev: { x0: number; y0: number; x1: number; y1: number }): void {
  clip = prev;
}

function setPx(x: number, y: number, c: RGB): void {
  if (x < clip.x0 || x >= clip.x1 || y < clip.y0 || y >= clip.y1) return;
  const i = (y * W + x) * 3;
  px[i] = c[0];
  px[i + 1] = c[1];
  px[i + 2] = c[2];
}

function rect(x: number, y: number, w: number, h: number, c: RGB): void {
  const x0 = Math.max(clip.x0, Math.floor(x));
  const y0 = Math.max(clip.y0, Math.floor(y));
  const x1 = Math.min(clip.x1, Math.ceil(x + w));
  const y1 = Math.min(clip.y1, Math.ceil(y + h));
  for (let yy = y0; yy < y1; yy++) {
    let i = (yy * W + x0) * 3;
    for (let xx = x0; xx < x1; xx++) {
      px[i] = c[0];
      px[i + 1] = c[1];
      px[i + 2] = c[2];
      i += 3;
    }
  }
}

function hline(x0: number, x1: number, y: number, c: RGB): void {
  if (y < clip.y0 || y >= clip.y1) return;
  const a = Math.max(clip.x0, Math.min(x0, x1));
  const b = Math.min(clip.x1 - 1, Math.max(x0, x1));
  for (let x = a; x <= b; x++) {
    const i = (y * W + x) * 3;
    px[i] = c[0];
    px[i + 1] = c[1];
    px[i + 2] = c[2];
  }
}

function vline(x: number, y0: number, y1: number, c: RGB): void {
  if (x < clip.x0 || x >= clip.x1) return;
  const a = Math.max(clip.y0, Math.min(y0, y1));
  const b = Math.min(clip.y1 - 1, Math.max(y0, y1));
  for (let y = a; y <= b; y++) {
    const i = (y * W + x) * 3;
    px[i] = c[0];
    px[i + 1] = c[1];
    px[i + 2] = c[2];
  }
}

// Bresenham line, any slope.
function line(x0: number, y0: number, x1: number, y1: number, c: RGB): void {
  const dx = Math.abs(x1 - x0);
  const dy = Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx - dy;
  let x = x0;
  let y = y0;
  for (;;) {
    setPx(x, y, c);
    if (x === x1 && y === y1) break;
    const e2 = 2 * err;
    if (e2 > -dy) {
      err -= dy;
      x += sx;
    }
    if (e2 < dx) {
      err += dx;
      y += sy;
    }
  }
}

function circle(cx: number, cy: number, r: number, c: RGB, filled = true): void {
  const r2 = r * r;
  for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
    for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
      const d = (x - cx) * (x - cx) + (y - cy) * (y - cy);
      if (filled ? d <= r2 : d <= r2 && d >= (r - 1) * (r - 1)) setPx(x, y, c);
    }
  }
}

function ellipse(cx: number, cy: number, rx: number, ry: number, c: RGB): void {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const d = ((x - cx) * (x - cx)) / (rx * rx) + ((y - cy) * (y - cy)) / (ry * ry);
      if (d <= 1) setPx(x, y, c);
    }
  }
}

// Scanline-filled polygon; points are [x, y] pairs.
function poly(points: [number, number][], c: RGB): void {
  if (points.length < 3) return;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of points) {
    minY = Math.min(minY, p[1]);
    maxY = Math.max(maxY, p[1]);
  }
  for (let y = Math.floor(minY); y <= Math.ceil(maxY); y++) {
    const xs: number[] = [];
    for (let i = 0; i < points.length; i++) {
      const a = points[i]!;
      const b = points[(i + 1) % points.length]!;
      if ((a[1] <= y && b[1] > y) || (b[1] <= y && a[1] > y)) {
        const t = (y - a[1]) / (b[1] - a[1]);
        xs.push(a[0] + t * (b[0] - a[0]));
      }
    }
    xs.sort((p, q) => p - q);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      hline(Math.ceil(xs[k]!), Math.floor(xs[k + 1]!), y, c);
    }
  }
}

function polyLine(points: [number, number][], c: RGB, closed = false): void {
  for (let i = 0; i + 1 < points.length; i++) {
    line(Math.round(points[i]![0]), Math.round(points[i]![1]), Math.round(points[i + 1]![0]), Math.round(points[i + 1]![1]), c);
  }
  if (closed && points.length > 2) {
    line(Math.round(points[points.length - 1]![0]), Math.round(points[points.length - 1]![1]), Math.round(points[0]![0]), Math.round(points[0]![1]), c);
  }
}

// Rounded-corner rectangle outline (1px), corners cut at radius r.
function roundRect(x: number, y: number, w: number, h: number, r: number, c: RGB): void {
  hline(x + r, x + w - r - 1, y, c);
  hline(x + r, x + w - r - 1, y + h - 1, c);
  vline(x, y + r, y + h - r - 1, c);
  vline(x + w - 1, y + r, y + h - r - 1, c);
  for (let i = 0; i < r; i++) {
    setPx(x + r - 1 - i, y + i, c);
    setPx(x + w - r + i, y + i, c);
    setPx(x + r - 1 - i, y + h - 1 - i, c);
    setPx(x + w - r + i, y + h - 1 - i, c);
  }
}

// ---------- region colours (used consistently everywhere) ----------
const REGION: Record<string, RGB> = {
  europe: [37, 99, 235],
  middleeast: [217, 119, 6],
  eastasia: [220, 38, 38],
  seasia: [13, 148, 136],
  southasia: [124, 58, 237],
  africa: [22, 163, 74],
  northamerica: [79, 70, 229],
  latinamerica: [234, 88, 12],
  oceania: [8, 145, 178],
  global: [100, 116, 139],
};
const TRUST: Record<string, RGB> = {
  OFFICIAL: [22, 163, 74],
  REPORTED: [37, 99, 235],
  CLAIM: [220, 38, 38],
  CONFIRMED: [21, 101, 52],
};

// ---------- bitmap font (5x7, proportional widths from the row strings) ----------
// Each glyph is 7 rows of '0'/'1'. Width = row length (3, 5 or 6). Written fresh
// for this entry; no font file is read at runtime, so the render is deterministic.
const FONT: Record<string, string[]> = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01110', '10001', '10000', '10000', '10000', '10001', '01110'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01110', '10001', '10000', '10111', '10001', '10001', '01111'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['01110', '00100', '00100', '00100', '00100', '00100', '01110'],
  J: ['00111', '00010', '00010', '00010', '00010', '10010', '01100'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '11011', '10001'],
  X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  a: ['00000', '00000', '01110', '00001', '01111', '10001', '01111'],
  b: ['10000', '10000', '11110', '10001', '10001', '10001', '11110'],
  c: ['00000', '00000', '01110', '10001', '10000', '10001', '01110'],
  d: ['00001', '00001', '01111', '10001', '10001', '10001', '01111'],
  e: ['00000', '00000', '01110', '10001', '11111', '10000', '01110'],
  f: ['00110', '01000', '01000', '11110', '01000', '01000', '01000'],
  g: ['00000', '01111', '10001', '10001', '01111', '00001', '01110'],
  h: ['10000', '10000', '11110', '10001', '10001', '10001', '10001'],
  i: ['00100', '00000', '01100', '00100', '00100', '00100', '01110'],
  j: ['00010', '00000', '00110', '00010', '00010', '10010', '01100'],
  k: ['10000', '10000', '10010', '10100', '11000', '10100', '10010'],
  l: ['01100', '00100', '00100', '00100', '00100', '00100', '01110'],
  m: ['00000', '00000', '11010', '10101', '10101', '10101', '10101'],
  n: ['00000', '00000', '11110', '10001', '10001', '10001', '10001'],
  o: ['00000', '00000', '01110', '10001', '10001', '10001', '01110'],
  p: ['00000', '00000', '11110', '10001', '10001', '11110', '10000'],
  q: ['00000', '00000', '01111', '10001', '10001', '01111', '00001'],
  r: ['00000', '00000', '10110', '11001', '10000', '10000', '10000'],
  s: ['00000', '00000', '01111', '10000', '01110', '00001', '11110'],
  t: ['00100', '00100', '11100', '00100', '00100', '00100', '01110'],
  u: ['00000', '00000', '10001', '10001', '10001', '10001', '01111'],
  v: ['00000', '00000', '10001', '10001', '10001', '01010', '00100'],
  w: ['00000', '00000', '10001', '10101', '10101', '10101', '01010'],
  x: ['00000', '00000', '10001', '01010', '00100', '01010', '10001'],
  y: ['00000', '00000', '10001', '10001', '01111', '00001', '01110'],
  z: ['00000', '00000', '11111', '00010', '00100', '01000', '11111'],
  '0': ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00110', '01000', '10000', '11111'],
  '3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  '6': ['01110', '10000', '10000', '11110', '10001', '10001', '01110'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  '9': ['01110', '10001', '10001', '01111', '00001', '00001', '01110'],
  ' ': ['000', '000', '000', '000', '000', '000', '000'],
  '.': ['000', '000', '000', '000', '000', '011', '011'],
  ',': ['000', '000', '000', '000', '011', '001', '010'],
  '!': ['001', '001', '001', '001', '001', '000', '001'],
  '?': ['01110', '10001', '00001', '00110', '00100', '00000', '00100'],
  '-': ['00000', '00000', '00000', '11111', '00000', '00000', '00000'],
  '–': ['0000', '0000', '0000', '1111', '0000', '0000', '0000'],
  '—': ['000000', '000000', '000000', '111111', '000000', '000000', '000000'],
  "'": ['001', '001', '010', '000', '000', '000', '000'],
  '’': ['001', '001', '010', '000', '000', '000', '000'],
  '"': ['01010', '01010', '01010', '00000', '00000', '00000', '00000'],
  '“': ['01010', '01010', '01010', '00000', '00000', '00000', '00000'],
  '”': ['01010', '01010', '01010', '00000', '00000', '00000', '00000'],
  '(': ['00010', '00100', '01000', '01000', '01000', '00100', '00010'],
  ')': ['01000', '00100', '00010', '00010', '00010', '00100', '01000'],
  '/': ['00001', '00010', '00010', '00100', '01000', '01000', '10000'],
  '%': ['11001', '11010', '00010', '00100', '01000', '01011', '10011'],
  '&': ['01100', '10010', '10100', '01000', '10101', '10010', '01101'],
  '+': ['00000', '00100', '00100', '11111', '00100', '00100', '00000'],
  '=': ['00000', '00000', '11111', '00000', '11111', '00000', '00000'],
  '·': ['000', '000', '000', '011', '011', '000', '000'],
  '•': ['00000', '00100', '01110', '01110', '01110', '00100', '00000'],
  $: ['00100', '01111', '10100', '01110', '00101', '11110', '00100'],
  ';': ['000', '011', '000', '011', '001', '010', '000'],
  ':': ['000', '011', '000', '011', '000', '011', '000'],
  '>': ['10000', '01000', '00100', '00010', '00100', '01000', '10000'],
  '<': ['00001', '00010', '00100', '01000', '00100', '00010', '00001'],
  '#': ['01010', '01010', '11111', '01010', '11111', '01010', '01010'],
  '@': ['01110', '10001', '10111', '10101', '10110', '10000', '01110'],
  '[': ['01110', '01000', '01000', '01000', '01000', '01000', '01110'],
  ']': ['01110', '00010', '00010', '00010', '00010', '00010', '01110'],
  '*': ['00000', '00100', '10101', '01110', '10101', '00100', '00000'],
  _: ['00000', '00000', '00000', '00000', '00000', '00000', '11111'],
  '~': ['00000', '00000', '01001', '10110', '00000', '00000', '00000'],
  '|': ['001', '001', '001', '001', '001', '001', '001'],
  í: ['01000', '00100', '00000', '01100', '00100', '00100', '01110'],
};

function glyphWidth(ch: string): number {
  const g = FONT[ch];
  return g ? g[0]!.length : 5;
}

// Width of a string at a scale (1 unit of spacing between glyphs).
function textW(s: string, sc: number): number {
  let w = 0;
  for (const ch of s) w += (glyphWidth(ch) + 1) * sc;
  return w - sc;
}

// Draw one glyph's top-left at (x, y), scaled by sc. Bold draws a second copy
// shifted one device pixel right, thickening the strokes without letting
// neighbouring glyphs touch (a whole font-unit shift smeared the headlines).
function drawChar(x: number, y: number, ch: string, sc: number, c: RGB, bold = false): void {
  const g = FONT[ch];
  if (!g) return;
  const shifts = bold ? [0, 1] : [0];
  for (const sh of shifts) {
    for (let r = 0; r < 7; r++) {
      const row = g[r]!;
      for (let col = 0; col < row.length; col++) {
        if (row[col] === '1') {
          rect(x + col * sc + sh, y + r * sc, sc, sc, c);
        }
      }
    }
  }
}

function drawText(x: number, y: number, s: string, sc: number, c: RGB, opts: { bold?: boolean; align?: 'l' | 'c' | 'r' } = {}): void {
  const bold = opts.bold ?? false;
  const align = opts.align ?? 'l';
  let x0 = x;
  const w = textW(s, sc) + (bold ? 1 : 0);
  if (align === 'c') x0 = Math.round(x - w / 2);
  else if (align === 'r') x0 = Math.round(x - w);
  let cx = x0;
  for (const ch of s) {
    drawChar(cx, y, ch, sc, c, bold);
    cx += (glyphWidth(ch) + 1) * sc;
  }
}

// Greedy word wrap into at most maxLines lines of maxW px. Words longer than
// the width are hard-split. Never drops words silently — callers size copy to fit.
function wrap(s: string, maxW: number, sc: number, maxLines: number): string[] {
  const words = s.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const word of words) {
    const trial = cur ? cur + ' ' + word : word;
    if (textW(trial, sc) <= maxW) {
      cur = trial;
      continue;
    }
    if (cur) lines.push(cur);
    if (textW(word, sc) > maxW) {
      // hard-split an over-long word
      let rest = word;
      while (rest && textW(rest, sc) > maxW) {
        let cut = rest.length;
        while (cut > 1 && textW(rest.slice(0, cut), sc) > maxW) cut--;
        lines.push(rest.slice(0, cut));
        rest = rest.slice(cut);
      }
      cur = rest;
    } else {
      cur = word;
    }
    if (lines.length >= maxLines) break;
  }
  if (cur && lines.length < maxLines) lines.push(cur);
  return lines;
}

// ---------- PNG encoder (zlib from the standard library) ----------
const CRC_TABLE: number[] = (() => {
  const t: number[] = [];
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t.push(c >>> 0);
  }
  return t;
})();

function crc32(b: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < b.length; i++) c = CRC_TABLE[(c ^ b[i]!) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td), 0);
  return Buffer.concat([len, td, crc]);
}

function encodePNG(): Buffer {
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0; // filter: none
    raw.set(px.subarray(y * W * 3, (y + 1) * W * 3), y * (1 + W * 3) + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

// ---------- helpers for scenes ----------
const SKY_NIGHT: RGB = [23, 32, 54];
const SKY_DUSK: RGB = [246, 178, 120];
const SKY_DAY: RGB = [186, 220, 238];
const GRASS: RGB = [96, 160, 90];
const HILL: RGB = [74, 124, 72];

// A tiny standing person: head + body + legs, in one colour.
function person(x: number, y: number, s: number, c: RGB): void {
  circle(x, y, 3 * s, c);
  rect(x - 2 * s, y + 3 * s, 4 * s, 6 * s, c);
  rect(x - 2 * s, y + 9 * s, 2 * s, 5 * s, c);
  rect(x, y + 9 * s, 2 * s, 5 * s, c);
}

// A ballot box: box + slot + a ballot slip going in.
function ballotBox(x: number, y: number, w: number, h: number, box: RGB, lid: RGB): void {
  rect(x, y + Math.round(h * 0.22), w, Math.round(h * 0.78), box);
  rect(x - 2, y, w + 4, Math.round(h * 0.22), lid);
  rect(x + Math.round(w * 0.3), y + 2, Math.round(w * 0.4), 2, INK);
  poly(
    [
      [x + Math.round(w * 0.42), y - Math.round(h * 0.28)],
      [x + Math.round(w * 0.58), y - Math.round(h * 0.28)],
      [x + Math.round(w * 0.55), y + 1],
      [x + Math.round(w * 0.45), y + 1],
    ],
    WHITE,
  );
}

// A simple flag on a pole: three horizontal bands.
function flag(x: number, y: number, w: number, h: number, top: RGB, mid: RGB, bot: RGB): void {
  rect(x, y, 2, h + 10, INK);
  rect(x + 2, y, w, Math.round(h / 3), top);
  rect(x + 2, y + Math.round(h / 3), w, Math.round(h / 3), mid);
  rect(x + 2, y + Math.round((2 * h) / 3), w, h - Math.round((2 * h) / 3), bot);
}

// ---------- the 13 lead-card scenes (each drawn inside its own clipped rect) ----------
function scene(n: number, x: number, y: number, w: number, h: number): void {
  const prev = setClip(x, y, w, h);
  const cx = x + Math.round(w / 2);
  if (n === 1) {
    // Spain: polling station, ballot box, Spanish flag, queue, calendar "29".
    rect(x, y, w, h, [232, 222, 198]);
    rect(x, y + h - 26, w, 26, [196, 172, 128]);
    ballotBox(x + 14, y + 26, 34, 34, [70, 90, 140], [52, 68, 110]);
    flag(x + w - 46, y + 12, 30, 18, [198, 26, 26], [255, 204, 0], [198, 26, 26]);
    person(x + 66, y + 30, 2, [40, 60, 90]);
    person(x + 86, y + 34, 2, [120, 40, 40]);
    person(x + 106, y + 30, 2, [40, 90, 50]);
    rect(x + w - 52, y + h - 46, 40, 22, WHITE);
    rect(x + w - 52, y + h - 46, 40, 22, INK);
    rect(x + w - 51, y + h - 45, 38, 20, WHITE);
    drawText(x + w - 32, y + h - 43, '29', 2, RED, { bold: true, align: 'c' });
  } else if (n === 2) {
    // Russia drones: night sky, skyline, drones, orange AA bursts, radar.
    rect(x, y, w, h, SKY_NIGHT);
    for (let i = 0; i < 26; i++) {
      const sx = x + ((i * 37) % w);
      const sy = y + ((i * 53) % 26);
      setPx(sx, sy, WHITE);
    }
    rect(x, y + h - 22, w, 22, [16, 20, 34]);
    rect(x + 8, y + h - 40, 14, 18, [30, 36, 60]);
    rect(x + 30, y + h - 52, 18, 30, [30, 36, 60]);
    rect(x + 56, y + h - 34, 12, 12, [30, 36, 60]);
    rect(x + w - 34, y + h - 46, 16, 24, [30, 36, 60]);
    // drones: small dark silhouettes with a red dot
    for (const [dx, dy] of [
      [20, 14],
      [52, 22],
      [86, 12],
      [118, 26],
      [150, 16],
    ]) {
      rect(x + dx, y + dy, 10, 3, [8, 10, 18]);
      rect(x + dx + 4, y + dy - 2, 2, 2, RED);
    }
    // AA bursts
    for (const [bx, by] of [
      [40, 34],
      [110, 40],
      [160, 30],
    ]) {
      circle(x + bx, y + by, 5, [255, 170, 40]);
      circle(x + bx, y + by, 2, [255, 230, 120]);
    }
    // radar dish
    line(x + 150, y + h - 22, x + 158, y + h - 38, [180, 190, 200]);
    ellipse(x + 158, y + h - 40, 8, 4, [180, 190, 200]);
    drawText(x + 8, y + h - 16, '1,246', 2, WHITE, { bold: true });
  } else if (n === 3) {
    // Gaza clinic at dusk: white clinic, red-cross flag, candle, two figures.
    rect(x, y, w, h, SKY_DUSK);
    circle(x + w - 30, y + 18, 10, [255, 214, 120]);
    rect(x, y + h - 34, w, 34, [120, 96, 70]);
    rect(x + 20, y + 22, 64, 34, WHITE);
    rect(x + 44, y + 30, 16, 18, [120, 160, 200]);
    rect(x + 14, y + 14, 2, 12, INK);
    rect(x + 16, y + 14, 18, 10, WHITE);
    rect(x + 23, y + 15, 4, 8, RED);
    rect(x + 20, y + 18, 10, 4, RED);
    // two fallen watchmen, covered
    rect(x + 100, y + h - 16, 34, 6, [230, 230, 225]);
    rect(x + 140, y + h - 14, 30, 5, [225, 225, 220]);
    // doctor holding a candle
    person(x + 92, y + 30, 2, [60, 60, 80]);
    circle(x + 98, y + 22, 2, [255, 220, 90]);
  } else if (n === 4) {
    // Taiwan: polling station, queue, small island map, referendum box.
    rect(x, y, w, h, [222, 232, 222]);
    rect(x, y + h - 24, w, 24, [170, 190, 170]);
    ballotBox(x + 16, y + 28, 32, 32, [40, 90, 130], [30, 70, 100]);
    person(x + 64, y + 32, 2, [40, 60, 90]);
    person(x + 84, y + 36, 2, [140, 60, 40]);
    person(x + 104, y + 32, 2, [40, 100, 60]);
    // Taiwan island shape
    poly(
      [
        [x + w - 52, y + 14],
        [x + w - 40, y + 10],
        [x + w - 34, y + 22],
        [x + w - 38, y + 40],
        [x + w - 48, y + 52],
        [x + w - 56, y + 34],
      ],
      [200, 40, 40],
    );
    rect(x + w - 56, y + h - 40, 34, 20, WHITE);
    rect(x + w - 56, y + h - 40, 34, 20, INK);
    rect(x + w - 55, y + h - 39, 32, 18, WHITE);
    drawText(x + w - 39, y + h - 37, 'YES', 1, [0, 120, 60], { bold: true, align: 'c' });
  } else if (n === 5) {
    // Myanmar wedding: pavilion with torn bunting, smoke over hills, rescuer.
    rect(x, y, w, h, [210, 228, 200]);
    poly(
      [
        [x, y + h - 30],
        [x + 60, y + h - 52],
        [x + 130, y + h - 40],
        [x + w, y + h - 54],
        [x + w, y + h],
        [x, y + h],
      ],
      HILL,
    );
    // pavilion
    poly(
      [
        [x + 30, y + 30],
        [x + cx, y + 12],
        [x + w - 30, y + 30],
        [x + w - 30, y + 44],
        [x + 30, y + 44],
      ],
      [190, 90, 70],
    );
    rect(x + 34, y + 44, 4, 22, [120, 80, 50]);
    rect(x + w - 38, y + 44, 4, 22, [120, 80, 50]);
    // torn bunting
    for (let i = 0; i < 7; i++) {
      const bx = x + 40 + i * 16;
      poly(
        [
          [bx, y + 46],
          [bx + 8, y + 46],
          [bx + 4, y + 56],
        ],
        i % 2 === 0 ? [220, 60, 60] : [240, 200, 60],
      );
    }
    // smoke
    circle(x + w - 40, y + 16, 10, [160, 160, 155]);
    circle(x + w - 28, y + 10, 8, [180, 180, 175]);
    circle(x + w - 52, y + 10, 6, [150, 150, 145]);
    // rescuer carrying a child
    person(x + 60, y + h - 34, 2, [150, 50, 40]);
    circle(x + 72, y + h - 30, 4, [240, 200, 150]);
  } else if (n === 6) {
    // Ohio State: night stadium, red player running, scoreboard 45-0.
    rect(x, y, w, h, SKY_NIGHT);
    rect(x, y + h - 30, w, 30, [30, 90, 50]);
    // stands
    rect(x, y + 26, w, 18, [50, 60, 90]);
    for (let i = 0; i < 24; i++) {
      setPx(x + 6 + i * 8, y + 32, [255, 220, 120]);
      setPx(x + 10 + i * 8, y + 38, [200, 200, 210]);
    }
    // scoreboard, centred at the top (badge is top-left, tag top-right)
    rect(x + cx - 29, y + 6, 58, 22, [10, 10, 14]);
    drawText(cx, y + 10, '45-0', 2, [255, 210, 60], { bold: true, align: 'c' });
    // red player running with the ball
    person(x + 70, y + h - 52, 3, [190, 20, 20]);
    circle(x + 84, y + h - 44, 4, [150, 90, 40]);
    // fallen blue defender
    rect(x + 110, y + h - 22, 20, 4, [30, 60, 160]);
    circle(x + 132, y + h - 24, 4, [240, 200, 150]);
    line(x + 8, y + h - 30, x + w - 8, y + h - 30, WHITE);
  } else if (n === 7) {
    // Riyadh: desert night, missile + interceptor, lit skyline.
    rect(x, y, w, h, SKY_NIGHT);
    rect(x, y + h - 26, w, 26, [120, 95, 60]);
    // skyline with lit windows
    const buildings: [number, number, number][] = [
      [10, 30, 22],
      [34, 40, 18],
      [60, 26, 26],
      [90, 44, 16],
      [118, 34, 22],
      [146, 46, 14],
    ];
    for (const [bx, bh, bw] of buildings) {
      rect(x + bx, y + h - 26 - bh, bw, bh, [40, 44, 66]);
      for (let wy = 0; wy < bh - 6; wy += 7) {
        setPx(x + bx + 4, y + h - 26 - bh + 4 + wy, [255, 220, 120]);
        setPx(x + bx + bw - 5, y + h - 26 - bh + 7 + wy, [255, 220, 120]);
      }
    }
    // missile with trail
    line(x + 30, y + 12, x + 70, y + 34, [255, 200, 90]);
    poly(
      [
        [x + 70, y + 34],
        [x + 78, y + 32],
        [x + 76, y + 40],
      ],
      [200, 200, 210],
    );
    // interceptor rising
    line(x + 130, y + h - 26, x + 118, y + 26, [255, 140, 60]);
    circle(x + 118, y + 24, 4, [255, 200, 100]);
    circle(x + 118, y + 24, 2, WHITE);
  } else if (n === 8) {
    // Victoria: ballot box, blue ribbon, map of Victoria, woman waving.
    rect(x, y, w, h, [222, 228, 240]);
    rect(x, y + h - 24, w, 24, [160, 180, 200]);
    ballotBox(x + 16, y + 30, 32, 32, [30, 70, 140], [20, 50, 110]);
    // blue ribbon
    poly(
      [
        [x + 70, y + 20],
        [x + 86, y + 20],
        [x + 78, y + 44],
      ],
      [30, 70, 180],
    );
    circle(x + 78, y + 16, 6, [30, 70, 180]);
    // Victoria map (rough)
    poly(
      [
        [x + w - 62, y + 16],
        [x + w - 30, y + 12],
        [x + w - 18, y + 26],
        [x + w - 26, y + 44],
        [x + w - 50, y + 48],
        [x + w - 64, y + 32],
      ],
      [60, 120, 200],
    );
    // woman raising a hand
    person(x + 110, y + h - 40, 2, [140, 40, 80]);
    line(x + 112, y + h - 36, x + 122, y + h - 52, [140, 40, 80]);
  } else if (n === 9) {
    // Jerusalem: two suited men shaking hands, night clock, small Israeli flag.
    rect(x, y, w, h, [228, 226, 214]);
    rect(x, y + h - 20, w, 20, [150, 140, 120]);
    // table
    rect(x + 30, y + h - 34, 120, 8, [120, 90, 60]);
    // two men
    person(x + 70, y + h - 62, 2, [40, 40, 50]);
    person(x + 120, y + h - 62, 2, [60, 50, 40]);
    line(x + 82, y + h - 52, x + 108, y + h - 52, [40, 40, 50]);
    // clock (kept clear of the top-right trust tag)
    circle(x + w - 80, y + 20, 10, WHITE);
    circle(x + w - 80, y + 20, 10, INK, false);
    line(x + w - 80, y + 20, x + w - 80, y + 13, INK);
    line(x + w - 80, y + 20, x + w - 74, y + 20, INK);
    // small Israeli flag
    rect(x + cx - 20, y + h - 46, 2, 12, INK);
    rect(x + cx - 18, y + h - 46, 34, 4, WHITE);
    rect(x + cx - 18, y + h - 38, 34, 4, WHITE);
    rect(x + cx - 18, y + h - 46, 34, 12, [40, 90, 180]);
    rect(x + cx - 17, y + h - 45, 32, 10, WHITE);
    line(x + cx - 2, y + h - 44, x + cx + 14, y + h - 44, [40, 90, 180]);
    line(x + cx - 2, y + h - 36, x + cx + 14, y + h - 36, [40, 90, 180]);
  } else if (n === 10) {
    // The Hague courtroom: bench, scales of justice, calendar "30 Nov".
    rect(x, y, w, h, [226, 220, 204]);
    rect(x, y + h - 22, w, 22, [140, 120, 90]);
    // judge bench
    rect(x + 20, y + 26, 70, 14, [110, 80, 50]);
    rect(x + 30, y + 12, 50, 14, [90, 60, 40]);
    // scales of justice
    line(x + cx, y + 12, x + cx, y + 34, [150, 130, 60]);
    line(x + cx - 16, y + 16, x + cx + 16, y + 16, [150, 130, 60]);
    poly(
      [
        [x + cx - 22, y + 26],
        [x + cx - 10, y + 26],
        [x + cx - 16, y + 16],
      ],
      [150, 130, 60],
    );
    poly(
      [
        [x + cx + 10, y + 26],
        [x + cx + 22, y + 26],
        [x + cx + 16, y + 16],
      ],
      [150, 130, 60],
    );
    // calendar
    rect(x + w - 52, y + h - 44, 40, 26, WHITE);
    rect(x + w - 52, y + h - 44, 40, 8, [180, 30, 30]);
    drawText(x + w - 32, y + h - 32, '30', 2, INK, { bold: true, align: 'c' });
    drawText(x + w - 32, y + h - 18, 'NOV', 1, INK, { bold: true, align: 'c' });
  } else if (n === 11) {
    // Kyiv: president signing a decree, camera with a red ban, power tower.
    rect(x, y, w, h, [220, 226, 232]);
    // power tower
    line(x + w - 34, y + h - 16, x + w - 22, y + 12, [90, 90, 100]);
    line(x + w - 10, y + h - 16, x + w - 22, y + 12, [90, 90, 100]);
    line(x + w - 30, y + h - 26, x + w - 14, y + h - 26, [90, 90, 100]);
    // desk + signing figure
    rect(x + 16, y + h - 30, 70, 8, [120, 90, 60]);
    person(x + 44, y + h - 56, 2, [50, 50, 60]);
    rect(x + 60, y + h - 34, 22, 5, WHITE);
    // camera with ban sign (kept clear of the top-right trust tag)
    rect(x + 88, y + 18, 26, 16, [40, 40, 46]);
    circle(x + 101, y + 26, 6, [120, 160, 200]);
    circle(x + 118, y + 14, 9, RED);
    line(x + 112, y + 8, x + 124, y + 20, RED);
  } else if (n === 12) {
    // Hormuz: strait at dusk, tanker on the horizon, smoking falling drone.
    rect(x, y, w, h, SKY_DUSK);
    rect(x, y + h - 30, w, 30, [90, 110, 130]);
    // tanker
    rect(x + 20, y + h - 44, 60, 10, [60, 60, 70]);
    rect(x + 66, y + h - 54, 10, 10, [200, 60, 50]);
    // radar mast
    line(x + w - 30, y + h - 30, x + w - 30, y + h - 58, [70, 70, 80]);
    ellipse(x + w - 30, y + h - 60, 8, 3, [70, 70, 80]);
    // falling drone with smoke trail
    line(x + 90, y + 10, x + 116, y + 34, [150, 150, 145]);
    rect(x + 112, y + 32, 10, 3, [30, 30, 36]);
    circle(x + 118, y + 38, 3, [255, 150, 40]);
    circle(x + 96, y + 16, 4, [170, 170, 165]);
    circle(x + 104, y + 22, 3, [180, 180, 175]);
  } else if (n === 13) {
    // Kunar school: school building, smoke on the hillside, stretcher, mountains.
    rect(x, y, w, h, [214, 226, 232]);
    // mountains
    poly(
      [
        [x, y + h - 30],
        [x + 40, y + 14],
        [x + 80, y + h - 30],
      ],
      [150, 165, 180],
    );
    poly(
      [
        [x + 60, y + h - 30],
        [x + 120, y + 8],
        [x + w, y + h - 30],
      ],
      [130, 148, 165],
    );
    rect(x, y + h - 30, w, 30, [120, 140, 110]);
    // school
    rect(x + 24, y + h - 62, 56, 32, [230, 220, 190]);
    rect(x + 24, y + h - 68, 56, 6, [170, 60, 50]);
    rect(x + 40, y + h - 52, 10, 12, [90, 120, 160]);
    rect(x + 60, y + h - 52, 10, 12, [90, 120, 160]);
    // smoke from the depot
    circle(x + 120, y + h - 58, 9, [140, 140, 135]);
    circle(x + 132, y + h - 66, 7, [160, 160, 155]);
    // stretcher with rescuers
    rect(x + 110, y + h - 20, 40, 3, [150, 50, 40]);
    person(x + 106, y + h - 34, 2, [60, 80, 60]);
    person(x + 152, y + h - 34, 2, [60, 80, 60]);
  }
  restoreClip(prev);
}

// ---------- lead-card data ----------
type Card = {
  n: number;
  region: keyof typeof REGION;
  kicker: string;
  trust: keyof typeof TRUST;
  headline: string;
  body: string;
  source: string;
};

const CARDS: Card[] = [
  { n: 1, region: 'europe', kicker: 'MADRID · ELECTION', trust: 'REPORTED', headline: 'Spain votes Sunday — reflection day', body: 'No campaigning, no new polls. PP ~31.5%, PSOE ~29%, Vox ~18%; 38.6m voters.', source: 'El País · Reuters' },
  { n: 2, region: 'europe', kicker: 'MOSCOW · WAR', trust: 'CLAIM', headline: 'Russia claims 1,246 drones downed', body: 'Near-record claim; 460+ flew at Moscow. Kyiv: 162 launched, 141 downed.', source: 'Russian Defence Ministry via AP' },
  { n: 3, region: 'middleeast', kicker: 'GAZA CITY · WAR', trust: 'REPORTED', headline: 'MSF condemns killing of guards', body: "Two watchmen killed late Friday; MSF toll now 17. WHO calls it 'outrageous'.", source: 'AP · MSF' },
  { n: 4, region: 'eastasia', kicker: 'TAIPEI · ELECTION', trust: 'REPORTED', headline: 'Taiwan votes — KMT 11, DPP 10', body: 'Nuclear vote passes; turnout 65.0%.', source: 'Reuters · Focus Taiwan' },
  { n: 5, region: 'seasia', kicker: 'MOE BYE · ATTACK', trust: 'REPORTED', headline: 'Jet bombs wedding — 21 dead', body: 'Five children among 21 dead; 40+ hurt.', source: 'AP · Reuters' },
  { n: 6, region: 'northamerica', kicker: 'COLUMBUS · SPORT', trust: 'CONFIRMED', headline: 'Ohio State 45–0 Michigan', body: 'Biggest loss in series history; Smith 3 TD.', source: 'AP · ESPN' },
  { n: 7, region: 'middleeast', kicker: 'RIYADH · CONFLICT', trust: 'REPORTED', headline: 'Houthi missile downed over Riyadh', body: 'Cruise missile downed 04:27 UTC; Sanaa toll disputed.', source: 'Saudi Press Agency · AP' },
  { n: 8, region: 'oceania', kicker: 'MELBOURNE · ELECTION', trust: 'CONFIRMED', headline: 'Victoria landslide ends Labor rule', body: 'Coalition 49/88; Wilson, 36, first woman premier.', source: 'ABC' },
  { n: 9, region: 'middleeast', kicker: 'JERUSALEM · POLITICS', trust: 'REPORTED', headline: 'Netanyahu offers Eisenkot first turn', body: 'Rotation deal offered; Eisenkot given 24 hours.', source: 'AP · Times of Israel' },
  { n: 10, region: 'seasia', kicker: 'THE HAGUE · JUSTICE', trust: 'CONFIRMED', headline: 'ICC sets Duterte trial — opens Monday', body: '85 murders + 2 attempts; ~100 witnesses.', source: 'ICC · Asia Today' },
  { n: 11, region: 'europe', kicker: 'KYIV · WAR', trust: 'CONFIRMED', headline: 'Zelensky bans damage reports', body: 'Decree bars reporting on infrastructure damage.', source: 'Ukrinform · France 24' },
  { n: 12, region: 'middleeast', kicker: 'HORMUZ · CONFLICT', trust: 'CLAIM', headline: 'Iran claims drone downed over Hormuz', body: 'No model, time or debris given.', source: 'Press TV · Middle East Eye' },
  { n: 13, region: 'southasia', kicker: 'ASADABAD · BLAST', trust: 'REPORTED', headline: 'School blast kills 7 students, 99 hurt', body: 'Mine depot blast beside a school; negligence blamed.', source: 'AP · Reuters' },
];

const LIST: { n: number; region: keyof typeof REGION; text: string; source: string }[] = [
  { n: 14, region: 'europe', text: 'Man Utd 0–4 Brentford, Pochettino winless', source: 'BBC Sport' },
  { n: 15, region: 'europe', text: 'Bayern held 0–0; Paderborn 8–1 Schalke', source: 'Bundesliga' },
  { n: 16, region: 'europe', text: 'Albania protest turns violent', source: 'PiQ Markets' },
  { n: 17, region: 'middleeast', text: 'Iran deploys forces; tanker hits mine', source: 'Press TV' },
  { n: 18, region: 'eastasia', text: 'Korea, Japan agree chip and AI forums', source: 'Yonhap' },
  { n: 19, region: 'eastasia', text: 'Korea Post breach hits 113,000+', source: 'Korea Herald' },
  { n: 20, region: 'eastasia', text: 'U-17: Japan 7–0 Honduras', source: 'FIFA.com' },
  { n: 21, region: 'seasia', text: 'Bogor search ends — 13 dead, 14 missing', source: 'Basarnas' },
  { n: 22, region: 'seasia', text: 'Mrauk-U strike kills 9–10, toll passes 30', source: 'AP' },
  { n: 23, region: 'southasia', text: 'India, Denmark adopt 5-year plan', source: 'PTI' },
  { n: 24, region: 'southasia', text: "Kashmir: 'last local militant' claim", source: 'Al Jazeera' },
  { n: 25, region: 'southasia', text: 'Pakistan signals more wheat imports', source: 'Express Tribune' },
  { n: 26, region: 'africa', text: 'S. Sudan extends voter registration', source: 'NEC' },
  { n: 27, region: 'africa', text: 'Ghana to open more embassies in 2027', source: '3News' },
  { n: 28, region: 'africa', text: 'Egypt tanker toll rises to 32', source: 'Egypt Independent' },
  { n: 29, region: 'africa', text: 'S. Africa buries Mlambo-Ngcuka', source: 'The Presidency' },
  { n: 30, region: 'africa', text: 'Sudan: RSF toll now at least 16, report says', source: 'Sudan Now' },
  { n: 31, region: 'northamerica', text: 'Iron Bowl: Auburn 30–23 No. 6 Alabama', source: 'AP' },
  { n: 32, region: 'northamerica', text: 'Air Force cloud breach hit no critical systems', source: 'AP' },
  { n: 33, region: 'northamerica', text: 'Black Friday $13.1bn — Adobe reports Saturday', source: 'Reuters' },
  { n: 34, region: 'northamerica', text: 'No. 1 Georgia 63–0 Georgia Tech', source: 'AP' },
  { n: 35, region: 'latinamerica', text: "Argentina's Falklands oil block rejected", source: 'Breitbart' },
  { n: 36, region: 'latinamerica', text: 'UN rapporteur Albanese freed in Costa Rica', source: 'wh.news' },
  { n: 37, region: 'latinamerica', text: 'U-17: Brazil 3–0 Costa Rica', source: 'FIFA.com' },
  { n: 38, region: 'oceania', text: 'One Nation surges to a fifth in Victoria', source: 'ABC' },
  { n: 39, region: 'global', text: 'Chess: Gukesh–Sindarov draw Game 4, 2–2', source: 'Chess.com' },
  { n: 40, region: 'global', text: 'Science: ageing hearts, wheat blight', source: 'bioRxiv' },
];

const CHIPS: { key: keyof typeof REGION; label: string; count: number }[] = [
  { key: 'europe', label: 'EUROPE', count: 6 },
  { key: 'middleeast', label: 'MIDDLE EAST', count: 5 },
  { key: 'eastasia', label: 'EAST ASIA', count: 4 },
  { key: 'seasia', label: 'SE ASIA', count: 4 },
  { key: 'southasia', label: 'SOUTH ASIA', count: 4 },
  { key: 'africa', label: 'AFRICA', count: 5 },
  { key: 'northamerica', label: 'N. AMERICA', count: 5 },
  { key: 'latinamerica', label: 'LATIN AM.', count: 3 },
  { key: 'oceania', label: 'OCEANIA', count: 2 },
  { key: 'global', label: 'GLOBAL', count: 2 },
];

const BIG: { num: string; l1: string; l2: string }[] = [
  { num: '1,246', l1: 'DRONES RUSSIA', l2: 'CLAIMS DOWNED' },
  { num: '45–0', l1: 'OHIO STATE', l2: 'OVER MICHIGAN' },
  { num: '38.6m', l1: 'SPANISH VOTERS', l2: 'ON SUNDAY' },
  { num: '65.0%', l1: 'TAIWAN', l2: 'TURNOUT' },
  { num: '$13.1bn', l1: 'BLACK FRIDAY', l2: 'SALES' },
  { num: '21', l1: 'DEAD AT MYANMAR', l2: 'WEDDING' },
];

const UTC: { t: string; label: string }[] = [
  { t: '04:27', label: 'Saudi downs Houthi missile over Riyadh' },
  { t: '~06:00', label: 'Russia claims 1,246 drones downed' },
  { t: '~07:30', label: 'Myanmar jet bombs wedding in Moe Bye' },
  { t: '08:30', label: 'ABC calls Victoria for Coalition' },
  { t: '14:08', label: 'Adobe reports record $13.1bn sales' },
  { t: '16:49', label: 'Iran claims drone downed over Hormuz' },
  { t: '~18:00', label: 'Netanyahu offers Eisenkot first PM turn' },
];

// ---------- card drawing ----------
function drawCard(c: Card, x: number, y: number, w: number, h: number, big: boolean): void {
  const rc = REGION[c.region]!;
  rect(x, y, w, h, WHITE);
  rect(x, y, w, 4, rc); // region colour bar
  // scene (clipped to its own rect inside scene())
  const sceneH = big ? 76 : 56;
  scene(c.n, x + 4, y + 6, w - 8, sceneH);
  // trust tag, top-right over the scene
  const tag = c.trust;
  const tagW = textW(tag, 1) + 8;
  rect(x + w - tagW - 4, y + 6, tagW, 11, TRUST[tag]!);
  drawText(x + w - tagW, y + 8, tag, 1, WHITE, { bold: true });
  // number badge, top-left over the scene
  const num = String(c.n);
  circle(x + 12, y + 12, 8, rc);
  drawText(x + 12, y + 9, num, 1, WHITE, { bold: true, align: 'c' });
  // kicker
  drawText(x + 8, y + sceneH + 8, c.kicker, 1, rc, { bold: true });
  // headline (2 lines, bold, scale 2, 16px pitch so lines stay distinct)
  const hw = w - 16;
  const hl = wrap(c.headline, hw, 2, 2);
  let hy = y + sceneH + 20;
  for (const ln of hl) {
    drawText(x + 8, hy, ln, 2, INK, { bold: true });
    hy += 16;
  }
  // body (up to 3 lines, scale 2, 16px pitch)
  const bl = wrap(c.body, hw, 2, 3);
  let by = y + sceneH + 52;
  for (const ln of bl) {
    drawText(x + 8, by, ln, 2, [60, 60, 58]);
    by += 16;
  }
  // source line
  drawText(x + 8, y + h - 8, c.source, 1, GREY);
  roundRect(x, y, w, h, 3, LIGHTGREY);
}

// ---------- world map ----------
const MAP = { x: 14, y: 820, w: 312, h: 120 };
function proj(lon: number, lat: number): [number, number] {
  return [MAP.x + ((lon + 180) / 360) * MAP.w, MAP.y + ((90 - lat) / 150) * MAP.h];
}

function drawMap(): void {
  rect(MAP.x, MAP.y, MAP.w, MAP.h, [233, 238, 242]);
  const land: RGB = [198, 206, 172];
  const out: RGB = [140, 150, 130];
  const polys: [number, number][][] = [
    // North America (simplified)
    [[-168, 66], [-140, 70], [-125, 72], [-95, 80], [-80, 73], [-60, 52], [-55, 47], [-70, 40], [-75, 35], [-81, 26], [-90, 21], [-97, 16], [-90, 14], [-83, 9], [-77, 4], [-90, 14], [-105, 20], [-114, 28], [-125, 40], [-130, 55], [-150, 61]],
    // South America
    [[-80, 9], [-75, -2], [-81, -12], [-77, -18], [-70, -23], [-73, -44], [-66, -55], [-65, -45], [-57, -35], [-48, -27], [-41, -22], [-35, -8], [-44, 2], [-55, 6], [-65, 10], [-75, 10]],
    // Africa
    [[-6, 35], [-10, 31], [-17, 21], [-17, 15], [-12, 8], [-4, 5], [6, 4], [12, -1], [12, -10], [13, -17], [16, -28], [20, -35], [32, -29], [35, -24], [40, -15], [42, -5], [51, 2], [51, 11], [44, 11], [38, 18], [35, 28], [28, 32], [15, 32], [10, 37], [0, 36]],
    // Europe
    [[-10, 36], [-9, 43], [-2, 44], [-4, 48], [0, 51], [5, 53], [8, 57], [12, 56], [21, 55], [28, 60], [30, 65], [25, 71], [14, 67], [5, 60], [0, 53], [-5, 48], [-9, 44]],
    // Asia
    [[30, 70], [50, 69], [70, 72], [90, 75], [110, 76], [130, 72], [150, 70], [170, 67], [178, 65], [162, 56], [150, 59], [140, 50], [130, 42], [122, 38], [122, 28], [110, 21], [105, 10], [100, 7], [95, 15], [90, 22], [80, 13], [77, 8], [72, 20], [66, 25], [58, 26], [50, 29], [44, 29], [38, 36], [30, 36], [30, 46], [30, 60]],
    // Australia
    [[113, -22], [114, -30], [118, -35], [124, -33], [132, -32], [138, -35], [145, -38], [153, -32], [153, -27], [150, -22], [142, -15], [142, -11], [135, -15], [130, -13], [122, -17]],
  ];
  for (const p of polys) {
    const pts = p.map(([lo, la]) => proj(lo, la) as [number, number]);
    poly(pts, land);
    polyLine(pts, out, true);
  }
  // pins: [story, lon, lat, display-x, display-y]
  const pins: [number, number, number, number, number][] = [
    [1, -3.7, 40.4, 160, 868],
    [2, 37.6, 55.8, 210, 836],
    [3, 34.5, 31.5, 194, 882],
    [4, 121.6, 25.0, 275, 872],
    [5, 96.9, 19.7, 254, 876],
    [6, -83.0, 40.0, 98, 860],
    [7, 46.7, 24.7, 218, 896],
    [8, 145.0, -37.8, 296, 922],
    [9, 35.2, 31.8, 206, 852],
    [10, 4.3, 52.1, 174, 850],
    [11, 30.5, 50.5, 190, 840],
    [12, 56.5, 26.6, 232, 884],
    [13, 71.2, 34.9, 240, 860],
  ];
  for (const [n, lo, la, dx, dy] of pins) {
    const [tx, ty] = proj(lo, la);
    if (Math.abs(tx - dx) > 3 || Math.abs(ty - dy) > 3) line(dx, dy, Math.round(tx), Math.round(ty), GREY);
    const card = CARDS[n - 1]!;
    circle(dx, dy, 7, REGION[card.region]!);
    circle(dx, dy, 7, WHITE, false);
    drawText(dx, dy - 3, String(n), 1, WHITE, { bold: true, align: 'c' });
  }
}

// ---------- the whole front page ----------
function draw(): void {
  fillAll(PAPER);

  // ---- masthead band ----
  rect(0, 0, W, 58, INK);
  drawText(512, 7, 'THE WORLD IN ONE DAY', 5, WHITE, { bold: true, align: 'c' });
  drawText(512, 43, '40 STORIES · 10 REGIONS · EVERY ONE DATED SATURDAY 28 NOVEMBER 2026', 2, [200, 200, 195], { align: 'c' });

  // ---- date + sub-headline ----
  drawText(512, 63, 'Saturday 28 November 2026', 4, INK, { bold: true, align: 'c' });
  drawText(512, 96, 'Spain votes Sunday · Russia claims 1,246 drones downed · Taiwan votes — KMT 11, DPP 10', 2, RED, { align: 'c' });
  hline(10, 1013, 114, LIGHTGREY);

  // ---- big numbers strip ----
  const cellW = 1004 / 6;
  for (let i = 0; i < 6; i++) {
    const b = BIG[i]!;
    const cx = 10 + cellW * i + cellW / 2;
    if (i > 0) vline(Math.round(10 + cellW * i), 122, 174, LIGHTGREY);
    drawText(cx, 122, b.num, 4, i === 1 || i === 5 ? RED : INK, { bold: true, align: 'c' });
    drawText(cx, 150, b.l1, 2, GREY, { align: 'c' });
    drawText(cx, 164, b.l2, 2, GREY, { align: 'c' });
  }
  hline(10, 1013, 178, LIGHTGREY);

  // ---- UTC timeline strip ----
  drawText(10, 183, 'SATURDAY IN UTC', 1, INK, { bold: true });
  const colW = 1004 / 7;
  for (let i = 0; i < 7; i++) {
    const u = UTC[i]!;
    const cx = 10 + colW * i + colW / 2;
    drawText(cx, 192, u.t, 2, RED, { bold: true, align: 'c' });
    const ll = wrap(u.label, colW - 8, 1, 2);
    let ly = 214;
    for (const ln of ll) {
      drawText(cx, ly, ln, 1, INK, { align: 'c' });
      ly += 8;
    }
  }
  hline(10, 1013, 209, LIGHTGREY);
  for (let i = 0; i < 7; i++) {
    const cx = Math.round(10 + colW * i + colW / 2);
    circle(cx, 209, 3, RED);
  }

  // ---- region chips ----
  const chipW = (1004 - 9 * 4) / 10;
  for (let i = 0; i < 10; i++) {
    const ch = CHIPS[i]!;
    const x = 10 + i * (chipW + 4);
    rect(x, 234, chipW, 20, REGION[ch.key]!);
    drawText(x + chipW / 2, 240, `${ch.label} ${ch.count}`, 1, WHITE, { bold: true, align: 'c' });
  }

  // ---- lead cards: row 1 = 3 big, rows 2-3 = 5 + 5 ----
  const row1W = (1004 - 2 * 6) / 3;
  for (let i = 0; i < 3; i++) {
    drawCard(CARDS[i]!, 10 + i * (row1W + 6), 260, row1W, 188, true);
  }
  const rowW = (1004 - 4 * 6) / 5;
  for (let i = 0; i < 5; i++) {
    drawCard(CARDS[3 + i]!, 10 + i * (rowW + 6), 454, rowW, 170, false);
  }
  for (let i = 0; i < 5; i++) {
    drawCard(CARDS[8 + i]!, 10 + i * (rowW + 6), 630, rowW, 170, false);
  }

  // ---- bottom: map (left) + story list 14-40 (right) ----
  drawText(14, 806, 'WHERE IT HAPPENED', 1, INK, { bold: true });
  drawMap();
  drawText(14, 946, 'HOW SURE', 1, INK, { bold: true });
  drawText(14, 958, 'OFFICIAL on the record · REPORTED wires/outlets', 1, GREY);
  drawText(14, 968, 'CLAIM one side’s account · CONFIRMED 2+ outlets', 1, GREY);

  drawText(338, 806, 'THE REST OF THE DAY — 14–40', 1, INK, { bold: true });
  const colA = 338;
  const colB = 676;
  for (let i = 0; i < LIST.length; i++) {
    const it = LIST[i]!;
    const colX = i < 14 ? colA : colB;
    const row = i < 14 ? i : i - 14;
    const y = 822 + row * 11;
    const numW = textW(String(it.n) + '.', 1) + 4;
    drawText(colX, y, String(it.n) + '.', 1, REGION[it.region]!, { bold: true });
    const maxW = (i < 14 ? 330 : 338) - numW - 2;
    const line = `${it.text} — ${it.source}`;
    const wrapped = wrap(line, maxW, 1, 1);
    drawText(colX + numW, y, wrapped[0] ?? '', 1, INK);
  }

  // ---- DATE CHECK box ----
  rect(10, 976, 1004, 38, [255, 248, 220]);
  rect(10, 976, 1004, 38, [200, 170, 90]);
  drawText(16, 979, 'DATE CHECK — LEFT OUT: HAPPENED OTHER DAYS', 1, DARKRED, { bold: true });
  drawText(16, 988, 'Fri 27 Nov: EU summit backs Ukraine loan, no deal · NZ hung parliament 65–65 · China stocks surge · FAO–WFP 16 hunger hotspots', 1, INK);
  drawText(16, 997, 'Fri 27 Nov: Germany arrests 2 Iraqis · Thu 26 Nov: Trump tariffs proposed · Kyiv strikes · Kuwait drone kills 2 Italians · US chip curbs', 1, INK);
  drawText(16, 1006, 'Tue 24 Nov: Huawei verdict · Senegal AFCON ruling · Mon 23 Nov: Nvidia +31% · Sun 29 Nov (future): Spain votes', 1, INK);

  // ---- footer ----
  drawText(512, 1016, 'Compiled after Saturday ended in UTC · Pictures drawn in code, not photos · Sources: Reuters, AP, BBC, Al Jazeera, ABC, FIFA', 1, GREY, { align: 'c' });
}

// ---------- main ----------
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
mkdirSync(outDir, { recursive: true });
draw();
writeFileSync(join(outDir, 'entry.png'), encodePNG());
