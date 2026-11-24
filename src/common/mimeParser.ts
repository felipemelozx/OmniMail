/**
 * Minimal, dependency-free MIME (RFC 2045/2047) parser.
 * Works in service workers (no DOM APIs required).
 */

export interface IMimeAttachment {
  name: string;
  mimeType: string;
  size: number;
  /** Gmail-style attachment id derived from the MIME part path (e.g. "0.1"). */
  partId: string;
}

export interface IParsedMessage {
  subject: string;
  from: string;
  to: string;
  cc: string;
  date: string;
  html?: string;
  text?: string;
  attachments: IMimeAttachment[];
}

interface IMimePart {
  headers: Map<string, string>;
  body: string;
  partId: string;
}

// ---------- Helpers ----------

function splitHeaderBody(raw: string): { headerText: string; body: string } {
  const match = /\r?\n\r?\n/.exec(raw);
  if (!match) return { headerText: raw, body: '' };
  return {
    headerText: raw.slice(0, match.index),
    body: raw.slice(match.index + match[0].length),
  };
}

function parseHeaders(headerText: string): Map<string, string> {
  const headers = new Map<string, string>();
  // Unfold continuation lines
  const unfolded = headerText.replace(/\r?\n[ \t]+/g, ' ');
  for (const line of unfolded.split(/\r?\n/)) {
    const idx = line.indexOf(':');
    if (idx <= 0) continue;
    const key = line.slice(0, idx).trim().toLowerCase();
    const value = line.slice(idx + 1).trim();
    if (!headers.has(key)) headers.set(key, value);
  }
  return headers;
}

function parseHeaderParams(value: string): { value: string; params: Record<string, string> } {
  const parts = value.split(';');
  const main = (parts.shift() || '').trim().toLowerCase();
  const params: Record<string, string> = {};
  for (const p of parts) {
    const eq = p.indexOf('=');
    if (eq < 0) continue;
    const key = p.slice(0, eq).trim().toLowerCase();
    let val = p.slice(eq + 1).trim();
    if (val.startsWith('"') && val.endsWith('"')) val = val.slice(1, -1);
    // RFC 2231: filename*=utf-8''name%20here
    if (key.endsWith('*')) {
      const m = /^([^']*)'[^']*'(.*)$/.exec(val);
      const charset = m?.[1] || 'utf-8';
      const encoded = m ? m[2] : val;
      try {
        const bytes = Uint8Array.from(
          encoded.replace(/%([0-9a-f]{2})/gi, (_, h) => String.fromCharCode(parseInt(h, 16))),
          (c) => c.charCodeAt(0)
        );
        params[key.slice(0, -1)] = bytesToString(bytes, charset);
      } catch {
        params[key.slice(0, -1)] = encoded;
      }
    } else {
      params[key] = val;
    }
  }
  return { value: main, params };
}

function bytesToString(bytes: Uint8Array, charset = 'utf-8'): string {
  try {
    return new TextDecoder(charset.toLowerCase() || 'utf-8').decode(bytes);
  } catch {
    return new TextDecoder('utf-8').decode(bytes);
  }
}

function latin1ToBytes(str: string): Uint8Array {
  const bytes = new Uint8Array(str.length);
  for (let i = 0; i < str.length; i++) bytes[i] = str.charCodeAt(i) & 0xff;
  return bytes;
}

function decodeBase64ToBytes(input: string): Uint8Array {
  const clean = input.replace(/[^A-Za-z0-9+/=]/g, '');
  try {
    return latin1ToBytes(atob(clean));
  } catch {
    return new Uint8Array();
  }
}

function decodeQuotedPrintableToBytes(input: string): Uint8Array {
  const softBreaksRemoved = input.replace(/=\r?\n/g, '');
  const out: number[] = [];
  for (let i = 0; i < softBreaksRemoved.length; i++) {
    const ch = softBreaksRemoved[i];
    if (ch === '=' && /^[0-9A-Fa-f]{2}$/.test(softBreaksRemoved.slice(i + 1, i + 3))) {
      out.push(parseInt(softBreaksRemoved.slice(i + 1, i + 3), 16));
      i += 2;
    } else {
      const code = ch.charCodeAt(0);
      if (code < 0x80) {
        out.push(code);
      } else {
        // Already-decoded unicode char (raw text came through an HTML page)
        out.push(...new TextEncoder().encode(ch));
      }
    }
  }
  return Uint8Array.from(out);
}

/** Decode RFC 2047 encoded-words: =?charset?B?...?= / =?charset?Q?...?= */
export function decodeEncodedWords(value: string): string {
  if (!value) return '';
  return value
    .replace(/(=\?[^?]+\?[BbQq]\?[^?]*\?=)\s+(?==\?)/g, '$1')
    .replace(/=\?([^?]+)\?([BbQq])\?([^?]*)\?=/g, (_, charset: string, enc: string, text: string) => {
      try {
        const bytes =
          enc.toUpperCase() === 'B'
            ? decodeBase64ToBytes(text)
            : decodeQuotedPrintableToBytes(text.replace(/_/g, ' '));
        return bytesToString(bytes, charset);
      } catch {
        return text;
      }
    });
}

function decodePartBody(part: IMimePart): { text: string; size: number; bytes?: Uint8Array } {
  const encoding = (part.headers.get('content-transfer-encoding') || '7bit').toLowerCase().trim();
  const { params } = parseHeaderParams(part.headers.get('content-type') || 'text/plain');
  const charset = params.charset || 'utf-8';

  if (encoding === 'base64') {
    const bytes = decodeBase64ToBytes(part.body);
    return { text: bytesToString(bytes, charset), size: bytes.length, bytes };
  }
  if (encoding === 'quoted-printable') {
    const bytes = decodeQuotedPrintableToBytes(part.body);
    return { text: bytesToString(bytes, charset), size: bytes.length, bytes };
  }
  // 7bit / 8bit / binary: the text is already decoded by the transport
  const bytes = new TextEncoder().encode(part.body);
  return { text: part.body, size: part.body.length, bytes };
}

export function uint8ArrayToBase64(bytes: Uint8Array): string {
  let binary = '';
  const len = bytes.byteLength;
  const chunkSize = 0x8000;
  for (let i = 0; i < len; i += chunkSize) {
    const chunk = bytes.subarray(i, Math.min(i + chunkSize, len));
    binary += String.fromCharCode.apply(null, chunk as unknown as number[]);
  }
  return btoa(binary);
}

function parsePart(raw: string, partId: string, out: IMimePart[]): void {
  const { headerText, body } = splitHeaderBody(raw);
  const headers = parseHeaders(headerText);
  const { value: contentType, params } = parseHeaderParams(headers.get('content-type') || 'text/plain');

  if (contentType.startsWith('multipart/') && params.boundary) {
    const boundary = params.boundary;
    const escaped = boundary.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const closeIdx = body.search(new RegExp(`\\r?\\n?--${escaped}--`));
    const contentBody = closeIdx !== -1 ? body.slice(0, closeIdx) : body;
    const sections = contentBody.split(new RegExp(`\\r?\\n?--${escaped}[ \\t]*(?:\\r?\\n|$)`));
    // First chunk is the preamble
    const children = sections.slice(1).filter((s) => s.trim().length > 0);
    children.forEach((child, i) => parsePart(child, `${partId}.${i}`, out));
    return;
  }

  out.push({ headers, body, partId });
}

// ---------- Public API ----------

export function parseMimeMessage(raw: string): IParsedMessage {
  const normalized = raw.replace(/^\s+/, '');
  const { headerText } = splitHeaderBody(normalized);
  const topHeaders = parseHeaders(headerText);

  const leaves: IMimePart[] = [];
  parsePart(normalized, '0', leaves);

  let html: string | undefined;
  let text: string | undefined;
  const attachments: IMimeAttachment[] = [];
  const inlineImages = new Map<string, string>();

  for (const part of leaves) {
    const { value: contentType, params } = parseHeaderParams(part.headers.get('content-type') || 'text/plain');
    const disposition = parseHeaderParams(part.headers.get('content-disposition') || '');
    const filename = decodeEncodedWords(disposition.params.filename || params.name || '');
    const contentId = (part.headers.get('content-id') || '').replace(/[<>]/g, '').trim();
    const isAttachment = disposition.value === 'attachment' || (!!filename && disposition.value !== 'inline');

    if (!isAttachment && contentType === 'text/html' && html === undefined) {
      html = decodePartBody(part).text;
      continue;
    }
    if (!isAttachment && contentType === 'text/plain' && text === undefined) {
      text = decodePartBody(part).text;
      continue;
    }

    const decoded = decodePartBody(part);

    const encoding = (part.headers.get('content-transfer-encoding') || '7bit').toLowerCase().trim();
    const isImage = contentType.startsWith('image/');
    if (isImage && (contentId || disposition.value === 'inline' || filename)) {
      let b64 = '';
      if (encoding === 'base64') {
        b64 = part.body.replace(/[^A-Za-z0-9+/=]/g, '');
      } else if (decoded.bytes && decoded.bytes.length > 0) {
        b64 = uint8ArrayToBase64(decoded.bytes);
      }

      if (b64 && (!decoded.bytes || decoded.bytes.length < 25_000_000)) {
        const dataUri = `data:${contentType};base64,${b64}`;
        if (contentId) {
          inlineImages.set(contentId, dataUri);
          inlineImages.set(contentId.toLowerCase(), dataUri);
          if (contentId.includes('@')) {
            const shortId = contentId.split('@')[0];
            inlineImages.set(shortId, dataUri);
            inlineImages.set(shortId.toLowerCase(), dataUri);
          }
        }
        if (filename) {
          inlineImages.set(filename, dataUri);
          inlineImages.set(filename.toLowerCase(), dataUri);
        }
        const contentLocation = (part.headers.get('content-location') || '').trim();
        if (contentLocation) {
          inlineImages.set(contentLocation, dataUri);
          inlineImages.set(contentLocation.toLowerCase(), dataUri);
        }

        if (disposition.value === 'inline' && !filename) continue;
      }
    }

    if (filename || isAttachment) {
      attachments.push({
        name: filename || 'anexo',
        mimeType: contentType,
        size: decoded.size,
        partId: part.partId,
      });
    }
  }

  if (html && inlineImages.size > 0) {
    html = html.replace(/cid:([^"'\s)>]+)/gi, (m, rawCid: string) => {
      const cleanCid = rawCid.replace(/^<|>$/g, '').trim();
      let decodedCid = cleanCid;
      try {
        decodedCid = decodeURIComponent(cleanCid);
      } catch {
        // ignore
      }
      return (
        inlineImages.get(cleanCid) ||
        inlineImages.get(decodedCid) ||
        inlineImages.get(cleanCid.toLowerCase()) ||
        inlineImages.get(decodedCid.toLowerCase()) ||
        (cleanCid.includes('@') ? inlineImages.get(cleanCid.split('@')[0]) : undefined) ||
        m
      );
    });
  }

  return {
    subject: decodeEncodedWords(topHeaders.get('subject') || ''),
    from: decodeEncodedWords(topHeaders.get('from') || ''),
    to: decodeEncodedWords(topHeaders.get('to') || ''),
    cc: decodeEncodedWords(topHeaders.get('cc') || ''),
    date: topHeaders.get('date') || '',
    html,
    text,
    attachments,
  };
}
