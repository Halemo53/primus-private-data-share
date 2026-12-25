import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  computeJwkFingerprint,
  decryptWithAesGcm,
  encryptResultForBuyer,
  formatComputationLabel,
  runComputation,
} from '@/lib/crypto-server';
import { attestPaymentWithPrimus, verifyPaymentAttestation } from '@/lib/primus';
import { getStoredListingById, recordPurchase } from '@/lib/store';
import type { PurchaseRecord } from '@/lib/types';

const rsaJwkSchema = z.object({
  kty: z.literal('RSA'),
  n: z.string().min(64),
  e: z.string().min(1),
  alg: z.string().optional(),
  ext: z.boolean().optional(),
  key_ops: z.array(z.string()).optional(),
});

const purchaseSchema = z.object({
  listingId: z.string().trim().min(1),
  buyerAddress: z
    .string()
    .trim()
    .regex(/^0x[a-fA-F0-9]{40}$/, 'Connect or provide a valid 0x EVM buyer address.'),
  buyerPublicKeyJwk: rsaJwkSchema,
  computation: z.object({
    type: z.enum([
      'count_rows',
      'sum_column',
      'avg_column',
      'min_max_column',
      'extract_field',
      'keyword_count',
    ]),
    targetField: z.string().trim().max(120).optional(),
    keyword: z.string().trim().max(120).optional(),
  }),
  txHash: z.string().trim().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = purchaseSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message || 'Invalid purchase request.',
          issues: parsed.error.issues,
        },
        { status: 400 }
      );
    }

    const stored = getStoredListingById(parsed.data.listingId);
    if (!stored) {
      return NextResponse.json({ error: 'Dataset listing not found.' }, { status: 404 });
    }

    // 1. Verify payment via Primus zkTLS (or verifiable HMAC simulation when MOCK_PRIMUS=true)
    const attestation = await attestPaymentWithPrimus({
      listingId: stored.id,
      payerAddress: parsed.data.buyerAddress,
      recipientAddress: stored.creatorAddress,
      amountTokens: stored.priceTokens,
      tokenSymbol: stored.tokenSymbol,
      txHash: parsed.data.txHash,
    });

    const verification = await verifyPaymentAttestation(attestation);
    if (!verification.valid) {
      return NextResponse.json(
        {
          error: 'Payment verification attestation failed.',
          verification,
        },
        { status: 402 }
      );
    }

    // 2. Transiently decrypt dataset with server-held symmetric key K
    const plaintext = decryptWithAesGcm({
      encryptedContent: stored.encryptedContent,
      iv: stored.iv,
      authTag: stored.authTag,
      symmetricKeyHex: stored.symmetricKeyHex,
    });

    // 3. Execute requested computation (demo simulation — server sees plaintext in RAM during compute)
    const computationOutput = runComputation({
      listingId: stored.id,
      listingTitle: stored.title,
      format: stored.schema.format,
      plaintext,
      request: parsed.data.computation,
    });

    // 4. Encrypt result with buyer's RSA-OAEP public key so only buyer's private key can decrypt
    const encryptedEnvelope = encryptResultForBuyer(
      computationOutput,
      parsed.data.buyerPublicKeyJwk as JsonWebKey
    );

    const fingerprint = computeJwkFingerprint(parsed.data.buyerPublicKeyJwk as JsonWebKey);

    const purchase: PurchaseRecord = {
      id: `pur_${crypto.randomBytes(6).toString('hex')}`,
      listingId: stored.id,
      listingTitle: stored.title,
      category: stored.category,
      buyerAddress: parsed.data.buyerAddress,
      creatorAddress: stored.creatorAddress,
      priceTokens: stored.priceTokens,
      tokenSymbol: stored.tokenSymbol,
      computation: parsed.data.computation,
      computationLabel: formatComputationLabel(computationOutput.computation),
      buyerPublicKeyFingerprint: fingerprint,
      encryptedResultBase64: encryptedEnvelope.encryptedResultBase64,
      encryptedKeyAlgorithm: encryptedEnvelope.encryptedKeyAlgorithm,
      resultHash: encryptedEnvelope.resultHash,
      attestation,
      attestationVerified: verification.valid,
      createdAt: new Date().toISOString(),
    };

    recordPurchase(purchase);

    return NextResponse.json({
      purchase,
      verification,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : 'Unable to complete zkTLS verification and computation.',
      },
      { status: 500 }
    );
  }
}
