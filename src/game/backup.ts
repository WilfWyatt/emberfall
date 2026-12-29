import { SAVE_VERSION, parseSave } from './engine';
import type { GameState } from './types';

const PLAIN_PREFIX = `EMBERFALL-SAVE-${SAVE_VERSION}:`;
const GZIP_PREFIX = `EMBERFALL-SAVE-${SAVE_VERSION}-G:`;
const MAX_CODE_LENGTH = 2_000_000;

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(text: string): Uint8Array {
  if (!/^[A-Za-z0-9_-]+$/.test(text)) throw new Error('bad code');
  const padded = text.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (text.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function toBlob(bytes: Uint8Array): Blob {
  const buffer = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buffer).set(bytes);
  return new Blob([buffer]);
}

async function gzip(text: string): Promise<Uint8Array | null> {
  if (typeof CompressionStream === 'undefined') return null;
  try {
    const stream = toBlob(new TextEncoder().encode(text)).stream().pipeThrough(new CompressionStream('gzip'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  } catch {
    return null;
  }
}

async function gunzip(bytes: Uint8Array): Promise<string> {
  if (typeof DecompressionStream === 'undefined') throw new Error('unsupported');
  const stream = toBlob(bytes).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Response(stream).text();
}

/** Turn a journey into a copyable text code. Uses gzip when the browser supports it. */
export async function encodeSaveCode(state: GameState): Promise<string> {
  const json = JSON.stringify(state);
  const packed = await gzip(json);
  if (packed) return GZIP_PREFIX + bytesToBase64Url(packed);
  return PLAIN_PREFIX + bytesToBase64Url(new TextEncoder().encode(json));
}

/** Turn a pasted save code back into a journey. Throws a message fit for the player. */
export async function decodeSaveCode(input: string): Promise<GameState> {
  const code = input.replace(/\s+/g, '');
  if (!code) throw new Error('Paste a save code first.');
  if (code.length > MAX_CODE_LENGTH) throw new Error('That code is too long to be an Emberfall save.');
  let json: string;
  if (code.startsWith(GZIP_PREFIX)) {
    if (typeof DecompressionStream === 'undefined') throw new Error('This browser cannot open compressed save codes.');
    try {
      json = await gunzip(base64UrlToBytes(code.slice(GZIP_PREFIX.length)));
    } catch {
      throw new Error('That save code is damaged or incomplete. Copy it again and check that no part is missing.');
    }
  } else if (code.startsWith(PLAIN_PREFIX)) {
    try {
      json = new TextDecoder().decode(base64UrlToBytes(code.slice(PLAIN_PREFIX.length)));
      JSON.parse(json);
    } catch {
      throw new Error('That save code is damaged or incomplete. Copy it again and check that no part is missing.');
    }
  } else {
    throw new Error('That is not an Emberfall save code. It should start with EMBERFALL-SAVE-.');
  }
  const state = parseSave(json);
  if (!state) throw new Error('That save code is not valid, or it comes from a different version of Emberfall.');
  return state;
}
