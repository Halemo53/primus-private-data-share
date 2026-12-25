'use client';

import type { DecryptedComputationResult } from './types';

export interface StoredBuyerKeyBundle {
  fingerprint: string;
  publicKeyJwk: JsonWebKey;
  privateKeyJwk: JsonWebKey;
  createdAt: string;
}

function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = window.atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

export async function computeClientJwkFingerprint(jwk: JsonWebKey): Promise<string> {
  const canonical = JSON.stringify({
    kty: jwk.kty,
    n: jwk.n,
    e: jwk.e,
  });
  const encoded = new TextEncoder().encode(canonical);
  const digest = await window.crypto.subtle.digest('SHA-256', encoded);
  const hashArray = Array.from(new Uint8Array(digest));
  return hashArray
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .slice(0, 16);
}

export async function generateBuyerRsaKeyPair(): Promise<StoredBuyerKeyBundle> {
  if (typeof window === 'undefined' || !window.crypto?.subtle) {
    throw new Error('Web Crypto API is unavailable in this browser context.');
  }

  const keyPair = await window.crypto.subtle.generateKey(
    {
      name: 'RSA-OAEP',
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: 'SHA-256',
    },
    true,
    ['encrypt', 'decrypt']
  );

  const publicKeyJwk = await window.crypto.subtle.exportKey('jwk', keyPair.publicKey);
  const privateKeyJwk = await window.crypto.subtle.exportKey('jwk', keyPair.privateKey);
  const fingerprint = await computeClientJwkFingerprint(publicKeyJwk);

  return {
    fingerprint,
    publicKeyJwk,
    privateKeyJwk,
    createdAt: new Date().toISOString(),
  };
}

interface HybridEnvelope {
  v: number;
  alg: string;
  wrappedKey: string;
  iv: string;
  ciphertext: string;
}

export async function decryptResultLocally(
  encryptedResultBase64: string,
  privateKeyJwk: JsonWebKey
): Promise<DecryptedComputationResult> {
  if (typeof window === 'undefined' || !window.crypto?.subtle) {
    throw new Error('Web Crypto API is unavailable in this browser context.');
  }

  const envelopeBytes = base64ToArrayBuffer(encryptedResultBase64);
  const envelopeJson = new TextDecoder().decode(envelopeBytes);
  const envelope = JSON.parse(envelopeJson) as HybridEnvelope;

  if (!envelope.wrappedKey || !envelope.iv || !envelope.ciphertext) {
    throw new Error('Malformed encrypted result envelope.');
  }

  const rsaPrivateKey = await window.crypto.subtle.importKey(
    'jwk',
    privateKeyJwk,
    {
      name: 'RSA-OAEP',
      hash: 'SHA-256',
    },
    false,
    ['decrypt']
  );

  const wrappedKeyBuffer = base64ToArrayBuffer(envelope.wrappedKey);
  const rawAesKey = await window.crypto.subtle.decrypt(
    { name: 'RSA-OAEP' },
    rsaPrivateKey,
    wrappedKeyBuffer
  );

  const aesKey = await window.crypto.subtle.importKey(
    'raw',
    rawAesKey,
    { name: 'AES-GCM' },
    false,
    ['decrypt']
  );

  const ivBuffer = base64ToArrayBuffer(envelope.iv);
  const ciphertextBuffer = base64ToArrayBuffer(envelope.ciphertext);

  const decryptedBuffer = await window.crypto.subtle.decrypt(
    {
      name: 'AES-GCM',
      iv: ivBuffer,
      tagLength: 128,
    },
    aesKey,
    ciphertextBuffer
  );

  const plaintext = new TextDecoder().decode(decryptedBuffer);
  return JSON.parse(plaintext) as DecryptedComputationResult;
}

export function formatShortAddress(address: string): string {
  if (!address || address.length < 12) return address;
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
