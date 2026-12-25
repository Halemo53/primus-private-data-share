import { NextRequest, NextResponse } from 'next/server';
import { verifyPaymentAttestation } from '@/lib/primus';

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { attestation?: unknown };
    let candidate = body.attestation ?? body;

    if (typeof candidate === 'string') {
      try {
        candidate = JSON.parse(candidate);
      } catch {
        return NextResponse.json(
          {
            valid: false,
            mode: 'simulated',
            reason: 'Provided proof string is not valid JSON.',
            checks: [
              {
                label: 'JSON parsing',
                passed: false,
                detail: 'Check for trailing commas, missing braces, or truncated text.',
              },
            ],
          },
          { status: 400 }
        );
      }
    }

    const result = await verifyPaymentAttestation(candidate);
    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    return NextResponse.json(
      {
        valid: false,
        mode: 'simulated',
        reason: err instanceof Error ? err.message : 'Unable to parse verification request.',
        checks: [],
      },
      { status: 400 }
    );
  }
}
