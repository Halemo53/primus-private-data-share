import crypto from 'node:crypto';
import type { AttestationPayload, VerificationResult } from './types';

const globalForPrimus = globalThis as unknown as {
  __primusMockSecret?: string;
};

function getMockSigningSecret(): string {
  if (!globalForPrimus.__primusMockSecret) {
    globalForPrimus.__primusMockSecret =
      process.env.PRIMUS_MOCK_SIGNING_SECRET ||
      crypto.randomBytes(32).toString('hex');
  }
  return globalForPrimus.__primusMockSecret;
}

export function getPrimusMode(): {
  mode: 'simulated' | 'live';
  configured: boolean;
  reason: string;
} {
  const forceMock = process.env.MOCK_PRIMUS !== 'false';
  const hasCreds = Boolean(process.env.PRIMUS_APP_ID && process.env.PRIMUS_APP_SECRET);

  if (forceMock) {
    return {
      mode: 'simulated',
      configured: true,
      reason: 'MOCK_PRIMUS mode is active. Payment proofs use HMAC-SHA256 simulated zkTLS attestations.',
    };
  }

  if (!hasCreds) {
    return {
      mode: 'simulated',
      configured: false,
      reason: 'PRIMUS_APP_ID or PRIMUS_APP_SECRET is unset; running simulated zkTLS attestations.',
    };
  }

  return {
    mode: 'live',
    configured: true,
    reason: 'Connected to Primus zkTLS Core SDK.',
  };
}

function deriveSimulatedSignerAddress(secret: string): string {
  const hash = crypto.createHash('sha256').update(`signer:${secret}`).digest('hex');
  return `0x${hash.slice(0, 40)}`;
}

function signSimulatedAttestation(canonicalPayload: string): string {
  return (
    '0x' +
    crypto
      .createHmac('sha256', getMockSigningSecret())
      .update(canonicalPayload)
      .digest('hex')
  );
}

function buildCanonicalPayload(att: Omit<AttestationPayload, 'signatures' | 'rawPrimusAttestation'>): string {
  return JSON.stringify({
    mode: att.mode,
    attestationId: att.attestationId,
    txHash: att.txHash,
    payerAddress: att.payerAddress,
    recipientAddress: att.recipientAddress,
    amountTokens: att.amountTokens,
    tokenSymbol: att.tokenSymbol,
    listingId: att.listingId,
    paymentStatus: att.paymentStatus,
    requestUrl: att.requestUrl,
    data: att.data,
    attConditions: att.attConditions,
    timestamp: att.timestamp,
  });
}

function isSafeExternalUrl(urlString: string): boolean {
  try {
    const parsed = new URL(urlString);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    const hostname = parsed.hostname.toLowerCase();
    if (
      hostname === 'localhost' ||
      hostname === '127.0.0.1' ||
      hostname === '0.0.0.0' ||
      hostname.endsWith('.local') ||
      hostname === '169.254.169.254' ||
      /^10\./.test(hostname) ||
      /^192\.168\./.test(hostname) ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(hostname)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export async function attestPaymentWithPrimus(params: {
  listingId: string;
  payerAddress: string;
  recipientAddress: string;
  amountTokens: number;
  tokenSymbol: string;
  txHash?: string;
}): Promise<AttestationPayload> {
  const { mode } = getPrimusMode();
  const txHash =
    params.txHash && /^0x[a-fA-F0-9]{16,66}$/.test(params.txHash)
      ? params.txHash
      : `0x${crypto.randomBytes(32).toString('hex')}`;
  const attestationId = `att_${crypto.randomBytes(10).toString('hex')}`;
  const timestamp = Math.floor(Date.now() / 1000);

  const responseResolves = [
    { keyName: 'paymentStatus', parseType: 'json', parsePath: '$.status' },
  ];

  // Live Primus zkTLS Core SDK flow when credentials & MOCK_PRIMUS=false
  if (mode === 'live') {
    const appId = process.env.PRIMUS_APP_ID!;
    const appSecret = process.env.PRIMUS_APP_SECRET!;
    const configuredApiUrl = process.env.PAYMENT_VERIFICATION_API_URL || '';

    if (configuredApiUrl && !isSafeExternalUrl(configuredApiUrl)) {
      throw new Error('PAYMENT_VERIFICATION_API_URL must be a safe public HTTP(S) URL.');
    }

    const requestUrl =
      configuredApiUrl ||
      `${process.env.APP_URL || 'https://example.com'}/api/mock-payment-status?tx=${encodeURIComponent(txHash)}`;

    const { PrimusCoreTLS } = await import('@primuslabs/zktls-core-sdk');
    const zkTLS = new PrimusCoreTLS();
    try {
      await zkTLS.init(appId, appSecret, 'auto');
      const request = {
        url: requestUrl,
        method: 'GET' as const,
        header: {},
        body: '',
      };
      const attRequest = zkTLS.generateRequestParams(request, responseResolves, params.payerAddress);
      const signedRequest = await zkTLS.sign(attRequest.toJsonString());
      const result = await zkTLS.startAttestation(signedRequest);
      const rawAttestation =
        (result && typeof result === 'object' && 'attestation' in result
          ? (result as { attestation: Record<string, unknown> }).attestation
          : (result as unknown as Record<string, unknown>)) || {};

      const isValid = zkTLS.verifyAttestation(
        rawAttestation as Parameters<typeof zkTLS.verifyAttestation>[0]
      );
      if (!isValid) {
        throw new Error('Primus zkTLS attestation signature verification failed.');
      }

      const dataStr =
        typeof rawAttestation.data === 'string'
          ? rawAttestation.data
          : JSON.stringify({ paymentStatus: 'CONFIRMED', txHash });

      const signatures = Array.isArray(rawAttestation.signatures)
        ? (rawAttestation.signatures as string[])
        : [];

      return {
        mode: 'live',
        attestationId,
        txHash,
        payerAddress: params.payerAddress,
        recipientAddress: params.recipientAddress,
        amountTokens: params.amountTokens,
        tokenSymbol: params.tokenSymbol,
        listingId: params.listingId,
        paymentStatus: 'CONFIRMED',
        requestUrl,
        responseResolves,
        data: dataStr,
        attConditions:
          typeof rawAttestation.attConditions === 'string'
            ? rawAttestation.attConditions
            : JSON.stringify(responseResolves),
        timestamp,
        attestors: Array.isArray(rawAttestation.attestors)
          ? (rawAttestation.attestors as Array<{ attestorAddr: string; url: string }>)
          : [],
        signatures,
        rawPrimusAttestation: rawAttestation,
      };
    } finally {
      await zkTLS.close().catch(() => {});
    }
  }

  // Simulated zkTLS attestation (MOCK_PRIMUS=true)
  const requestUrl = `/api/mock-payment-status?tx=${encodeURIComponent(txHash)}&amount=${params.amountTokens}`;
  const signerAddress = deriveSimulatedSignerAddress(getMockSigningSecret());

  const unsigned: Omit<AttestationPayload, 'signatures' | 'rawPrimusAttestation'> = {
    mode: 'simulated',
    attestationId,
    txHash,
    payerAddress: params.payerAddress,
    recipientAddress: params.recipientAddress,
    amountTokens: params.amountTokens,
    tokenSymbol: params.tokenSymbol,
    listingId: params.listingId,
    paymentStatus: 'CONFIRMED',
    requestUrl,
    responseResolves,
    data: JSON.stringify({
      paymentStatus: 'CONFIRMED',
      txHash,
      amountTokens: params.amountTokens,
      tokenSymbol: params.tokenSymbol,
      payerAddress: params.payerAddress,
      recipientAddress: params.recipientAddress,
    }),
    attConditions: JSON.stringify([
      [
        {
          field: '$.status',
          op: 'STREQ',
          value: 'CONFIRMED',
        },
      ],
    ]),
    timestamp,
    attestors: [
      {
        attestorAddr: signerAddress,
        url: 'primus-mock-attestor://local-demo',
      },
    ],
  };

  const signature = signSimulatedAttestation(buildCanonicalPayload(unsigned));

  return {
    ...unsigned,
    signatures: [signature],
  };
}

export async function verifyPaymentAttestation(
  rawInput: unknown
): Promise<VerificationResult> {
  if (!rawInput || typeof rawInput !== 'object') {
    return {
      valid: false,
      mode: 'simulated',
      reason: 'Attestation payload must be a valid JSON object.',
      checks: [
        {
          label: 'JSON structure',
          passed: false,
          detail: 'Expected an object containing attestation metadata and signatures.',
        },
      ],
    };
  }

  const candidate = rawInput as Partial<AttestationPayload>;

  // Live Primus verification path
  if (candidate.mode === 'live' && candidate.rawPrimusAttestation) {
    try {
      const { PrimusCoreTLS } = await import('@primuslabs/zktls-core-sdk');
      const zkTLS = new PrimusCoreTLS();
      const verified = zkTLS.verifyAttestation(
        candidate.rawPrimusAttestation as Parameters<typeof zkTLS.verifyAttestation>[0]
      );
      return {
        valid: verified,
        mode: 'live',
        reason: verified
          ? 'Live Primus zkTLS attestation signature matched the authorized attestor address.'
          : 'Live Primus zkTLS signature did not match the authorized attestor address.',
        checks: [
          {
            label: 'Payload structure',
            passed: true,
            detail: 'Contains rawPrimusAttestation envelope.',
          },
          {
            label: 'PrimusCoreTLS signature recovery',
            passed: verified,
            detail: verified
              ? 'Recovered signer matches Primus attestor address.'
              : 'Signature mismatch or tampered attestation data.',
          },
          {
            label: 'Payment status claim',
            passed: candidate.paymentStatus === 'CONFIRMED',
            detail: `Status field reported: ${candidate.paymentStatus || 'UNKNOWN'}`,
          },
        ],
        summary: {
          attestationId: String(candidate.attestationId || 'unknown'),
          paymentStatus: String(candidate.paymentStatus || 'UNKNOWN'),
          txHash: String(candidate.txHash || ''),
          payerAddress: String(candidate.payerAddress || ''),
          recipientAddress: String(candidate.recipientAddress || ''),
          amountTokens: Number(candidate.amountTokens || 0),
          tokenSymbol: String(candidate.tokenSymbol || 'USDC'),
          listingId: String(candidate.listingId || ''),
          timestamp: candidate.timestamp
            ? new Date(candidate.timestamp * 1000).toISOString()
            : '',
          signerAddress: candidate.attestors?.[0]?.attestorAddr || 'Primus Attestor',
        },
      };
    } catch (err) {
      return {
        valid: false,
        mode: 'live',
        reason:
          err instanceof Error
            ? `Primus verification error: ${err.message}`
            : 'Unable to verify live Primus attestation.',
        checks: [
          {
            label: 'PrimusCoreTLS verification',
            passed: false,
            detail: 'SDK threw an exception while decoding or verifying the attestation.',
          },
        ],
      };
    }
  }

  // Simulated zkTLS verification path
  const requiredFields: Array<keyof AttestationPayload> = [
    'mode',
    'attestationId',
    'txHash',
    'payerAddress',
    'recipientAddress',
    'amountTokens',
    'tokenSymbol',
    'listingId',
    'paymentStatus',
    'requestUrl',
    'data',
    'attConditions',
    'timestamp',
    'signatures',
  ];

  const missingFields = requiredFields.filter(
    (field) => candidate[field] === undefined || candidate[field] === null
  );

  if (missingFields.length > 0) {
    return {
      valid: false,
      mode: 'simulated',
      reason: `Attestation is missing required field(s): ${missingFields.join(', ')}.`,
      checks: [
        {
          label: 'Required fields',
          passed: false,
          detail: `Missing: ${missingFields.join(', ')}`,
        },
      ],
    };
  }

  const providedSig = Array.isArray(candidate.signatures) ? candidate.signatures[0] : '';
  const hasSigFormat = typeof providedSig === 'string' && /^0x[a-f0-9]{64}$/i.test(providedSig);

  const canonical = buildCanonicalPayload(
    candidate as Omit<AttestationPayload, 'signatures' | 'rawPrimusAttestation'>
  );
  const expectedSig = signSimulatedAttestation(canonical);

  let signatureValid = false;
  if (hasSigFormat) {
    const providedBuf = Buffer.from(providedSig.toLowerCase(), 'utf8');
    const expectedBuf = Buffer.from(expectedSig.toLowerCase(), 'utf8');
    if (providedBuf.length === expectedBuf.length) {
      signatureValid = crypto.timingSafeEqual(providedBuf, expectedBuf);
    }
  }

  const statusConfirmed = candidate.paymentStatus === 'CONFIRMED';
  let dataMatchesStatus = false;
  try {
    const parsedData = JSON.parse(String(candidate.data)) as {
      paymentStatus?: string;
      amountTokens?: number;
      txHash?: string;
    };
    dataMatchesStatus =
      parsedData.paymentStatus === candidate.paymentStatus &&
      parsedData.txHash === candidate.txHash &&
      Number(parsedData.amountTokens) === Number(candidate.amountTokens);
  } catch {
    dataMatchesStatus = false;
  }

  const allValid = signatureValid && statusConfirmed && dataMatchesStatus;
  const signerAddress =
    candidate.attestors?.[0]?.attestorAddr ||
    deriveSimulatedSignerAddress(getMockSigningSecret());

  return {
    valid: allValid,
    mode: 'simulated',
    reason: allValid
      ? 'Simulated zkTLS attestation signature is valid and payment claim is CONFIRMED.'
      : !signatureValid
      ? 'Signature check failed — attestation content was modified or signed by a different server session.'
      : !dataMatchesStatus
      ? 'Embedded response data does not match the top-level attestation fields.'
      : 'Attestation signature is valid, but paymentStatus is not CONFIRMED.',
    checks: [
      {
        label: 'Required envelope fields',
        passed: true,
        detail: 'All 14 required zkTLS attestation fields are present.',
      },
      {
        label: 'Attestor signature (HMAC-SHA256 demo)',
        passed: signatureValid,
        detail: signatureValid
          ? 'Constant-time signature matched the server attestor key.'
          : 'Signature mismatch — proof appears altered or forged.',
      },
      {
        label: 'Data claim consistency',
        passed: dataMatchesStatus,
        detail: dataMatchesStatus
          ? 'Resolved JSON data matches transaction hash, amount, and status.'
          : 'Embedded claim payload conflicts with outer metadata.',
      },
      {
        label: 'Payment confirmation check',
        passed: statusConfirmed,
        detail: `$.status resolved to "${candidate.paymentStatus}".`,
      },
    ],
    summary: {
      attestationId: String(candidate.attestationId),
      paymentStatus: String(candidate.paymentStatus),
      txHash: String(candidate.txHash),
      payerAddress: String(candidate.payerAddress),
      recipientAddress: String(candidate.recipientAddress),
      amountTokens: Number(candidate.amountTokens),
      tokenSymbol: String(candidate.tokenSymbol),
      listingId: String(candidate.listingId),
      timestamp: new Date(Number(candidate.timestamp) * 1000).toISOString(),
      signerAddress,
    },
  };
}
