import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const publicDir = path.resolve(process.cwd(), 'public');
fs.mkdirSync(publicDir, { recursive: true });

// CRC32 table for PNG chunks
const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  }
  crcTable[n] = c >>> 0;
}

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = crcTable[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  const crcVal = crc32(Buffer.concat([typeBuf, data]));
  crcBuf.writeUInt32BE(crcVal, 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function encodePng(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type RGBA
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace

  const stride = width * 4 + 1;
  const raw = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    raw[y * stride] = 0; // filter type None
    const srcOffset = y * width * 4;
    rgba.copy(raw, y * stride + 1, srcOffset, srcOffset + width * 4);
  }

  const compressed = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function blendPixel(buf, idx, r, g, b, alpha) {
  const a = clamp(alpha, 0, 1);
  if (a <= 0) return;
  const inv = 1 - a;
  buf[idx] = Math.round(r * a + buf[idx] * inv);
  buf[idx + 1] = Math.round(g * a + buf[idx + 1] * inv);
  buf[idx + 2] = Math.round(b * a + buf[idx + 2] * inv);
  buf[idx + 3] = 255;
}

// Minimalist Japanese Torii gate on vermilion-red (#C83E2B) background
function renderIcon(size) {
  const buf = Buffer.alloc(size * size * 4);

  // Fill background with vermilion gradient (#C83E2B -> #A82E1E)
  for (let y = 0; y < size; y++) {
    const t = y / (size - 1);
    const r = Math.round(209 * (1 - t) + 178 * t);
    const g = Math.round(69 * (1 - t) + 46 * t);
    const b = Math.round(49 * (1 - t) + 33 * t);
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      buf[idx] = r;
      buf[idx + 1] = g;
      buf[idx + 2] = b;
      buf[idx + 3] = 255;
    }
  }

  const s = size;
  const samples = 4; // 4x4 supersampling for crisp anti-aliased edges

  function insideRing(nx, ny) {
    const dx = nx - 0.5;
    const dy = ny - 0.5;
    const d = Math.hypot(dx, dy);
    return d >= 0.345 && d <= 0.375;
  }

  function insideTorii(nx, ny) {
    // Center at (0.5, 0.51)
    const dx = Math.abs(nx - 0.5);

    // Top curved kasagi beam
    const curve = 0.048 * Math.pow(dx / 0.25, 2);
    const topY = 0.315 - curve;
    const botY = 0.365 - curve * 0.65;
    if (dx <= 0.255 && ny >= topY && ny <= botY) return true;

    // Small cap on kasagi ends (gentle taper)
    if (dx > 0.255 && dx <= 0.275 && ny >= topY + 0.002 && ny <= topY + 0.036) return true;

    // Lower nuki beam
    if (dx <= 0.205 && ny >= 0.425 && ny <= 0.468) return true;

    // Center tablet (gakuzuka)
    if (dx <= 0.028 && ny >= 0.355 && ny <= 0.435) return true;

    // Left & right pillars (hashira) with slight inward slant
    const pillarCenter = 0.128 + (ny - 0.36) * 0.035;
    const pillarHalfW = 0.027;
    if (ny >= 0.36 && ny <= 0.725 && Math.abs(dx - pillarCenter) <= pillarHalfW) return true;

    // Pillar bases (nemaki)
    if (ny >= 0.695 && ny <= 0.735 && Math.abs(dx - pillarCenter) <= 0.039) return true;

    return false;
  }

  for (let y = 0; y < s; y++) {
    for (let x = 0; x < s; x++) {
      let ringHits = 0;
      let toriiHits = 0;

      for (let sy = 0; sy < samples; sy++) {
        for (let sx = 0; sx < samples; sx++) {
          const nx = (x + (sx + 0.5) / samples) / s;
          const ny = (y + (sy + 0.5) / samples) / s;
          if (insideRing(nx, ny)) ringHits++;
          if (insideTorii(nx, ny)) toriiHits++;
        }
      }

      const idx = (y * s + x) * 4;
      const denom = samples * samples;
      if (ringHits > 0) {
        blendPixel(buf, idx, 255, 250, 245, (ringHits / denom) * 0.35);
      }
      if (toriiHits > 0) {
        blendPixel(buf, idx, 255, 255, 255, toriiHits / denom);
      }
    }
  }

  return encodePng(size, size, buf);
}

const targets = [
  { name: 'apple-touch-icon.png', size: 180 },
  { name: 'icon-192.png', size: 192 },
  { name: 'icon-512.png', size: 512 },
];

for (const { name, size } of targets) {
  const png = renderIcon(size);
  const outPath = path.join(publicDir, name);
  fs.writeFileSync(outPath, png);
  console.log(`Generated ${name} (${size}x${size}, ${png.length} bytes)`);
}
