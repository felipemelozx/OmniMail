import fs from 'fs';
import path from 'path';
import zlib from 'zlib';

function createCrcTable() {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      if (c & 1) {
        c = 0xedb88320 ^ (c >>> 1);
      } else {
        c = c >>> 1;
      }
    }
    table[n] = c;
  }
  return table;
}

const crcTable = createCrcTable();

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = crcTable[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const len = data.length;
  const buf = Buffer.alloc(8 + len + 4);
  buf.writeUInt32BE(len, 0);
  buf.write(type, 4);
  data.copy(buf, 8);
  const typeAndData = buf.subarray(4, 8 + len);
  const crc = crc32(typeAndData);
  buf.writeUInt32BE(crc, 8 + len);
  return buf;
}

function generatePng(width, height, drawFn) {
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

  // IHDR
  const ihdrData = Buffer.alloc(13);
  ihdrData.writeUInt32BE(width, 0);
  ihdrData.writeUInt32BE(height, 4);
  ihdrData[8] = 8; // 8 bits per channel
  ihdrData[9] = 6; // RGBA
  ihdrData[10] = 0; // Deflate
  ihdrData[11] = 0; // Filter
  ihdrData[12] = 0; // No interlace
  const ihdrChunk = makeChunk('IHDR', ihdrData);

  // Raw image data with scanline filter 0
  const rawData = Buffer.alloc(height * (1 + width * 4));
  let offset = 0;

  for (let y = 0; y < height; y++) {
    rawData[offset++] = 0; // Filter byte: None
    for (let x = 0; x < width; x++) {
      const [r, g, b, a] = drawFn(x, y, width, height);
      rawData[offset++] = r;
      rawData[offset++] = g;
      rawData[offset++] = b;
      rawData[offset++] = a;
    }
  }

  const idatCompressed = zlib.deflateSync(rawData);
  const idatChunk = makeChunk('IDAT', idatCompressed);
  const iendChunk = makeChunk('IEND', Buffer.alloc(0));

  return Buffer.concat([signature, ihdrChunk, idatChunk, iendChunk]);
}

// Gmail icon generator (Red envelope with subtle envelope flap)
function gmailPixelShader(x, y, w, h) {
  // Normalize coords [0, 1]
  const nx = x / (w - 1);
  const ny = y / (h - 1);

  // Border radius rounded rectangle
  const cornerR = 0.18;
  const dx = Math.max(0, Math.max(cornerR - nx, nx - (1 - cornerR)));
  const dy = Math.max(0, Math.max(cornerR - ny, ny - (1 - cornerR)));
  const dist = Math.sqrt(dx * dx + dy * dy);
  if (dist > cornerR) {
    return [0, 0, 0, 0]; // Transparent background
  }

  // Base background: Gmail Red (#EA4335)
  let r = 0xea;
  let g = 0x43;
  let b = 0x35;
  let a = 255;

  // Inner envelope geometry
  // Top flap lines: V shape
  const flapY = 0.35 + Math.abs(nx - 0.5) * 0.45;
  if (ny > 0.22 && ny < 0.78 && nx > 0.15 && nx < 0.85) {
    // Inside envelope area
    if (Math.abs(ny - flapY) < (w < 32 ? 0.08 : 0.04)) {
      // White envelope fold line
      r = 255;
      g = 255;
      b = 255;
    } else if (ny > flapY) {
      // Bottom body of envelope (#FFFFFF with slight shadow or pure white)
      r = 255;
      g = 255;
      b = 255;
    }
  }

  return [r, g, b, a];
}

const outDir = path.resolve('public', 'icons');
if (!fs.existsSync(outDir)) {
  fs.mkdirSync(outDir, { recursive: true });
}

[16, 32, 48, 96, 128].forEach((size) => {
  const pngBuf = generatePng(size, size, gmailPixelShader);
  const filePath = path.join(outDir, `icon-${size}.png`);
  fs.writeFileSync(filePath, pngBuf);
  console.log(`Generated: ${filePath} (${size}x${size}, ${pngBuf.length} bytes)`);
});
