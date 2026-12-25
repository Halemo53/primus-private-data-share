import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createEncryptedListing, listPublicListings } from '@/lib/store';

const MAX_FILE_BYTES = 1_000_000; // 1 MB limit for demo MVP

const createListingSchema = z.object({
  title: z.string().trim().min(3, 'Title must be at least 3 characters.').max(120),
  description: z
    .string()
    .trim()
    .min(10, 'Description must be at least 10 characters.')
    .max(600),
  category: z.enum(['Finance', 'Healthcare', 'Supply Chain', 'Research']),
  creatorAddress: z
    .string()
    .trim()
    .regex(/^0x[a-fA-F0-9]{40}$/, 'Provide a valid 0x EVM creator address.'),
  priceTokens: z.number().finite().positive('Price must be greater than 0.').max(100000),
  tokenSymbol: z.string().trim().min(2).max(10).default('USDC'),
  fileName: z
    .string()
    .trim()
    .min(1)
    .max(120)
    .refine(
      (name) => /\.(csv|json|txt)$/i.test(name),
      'Only .csv, .json, and .txt datasets are supported.'
    ),
  content: z.string().min(1, 'File content cannot be empty.'),
});

export async function GET() {
  try {
    const listings = listPublicListings();
    return NextResponse.json({ listings });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unable to load listings.' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = createListingSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message || 'Invalid listing payload.',
          issues: parsed.error.issues,
        },
        { status: 400 }
      );
    }

    const byteSize = Buffer.byteLength(parsed.data.content, 'utf8');
    if (byteSize > MAX_FILE_BYTES) {
      return NextResponse.json(
        { error: 'Dataset exceeds the 1 MB demo upload limit.' },
        { status: 413 }
      );
    }

    // Validate JSON syntax if uploaded as .json
    if (parsed.data.fileName.toLowerCase().endsWith('.json')) {
      try {
        JSON.parse(parsed.data.content);
      } catch {
        return NextResponse.json(
          { error: 'Uploaded .json file contains invalid JSON syntax.' },
          { status: 400 }
        );
      }
    }

    const listing = createEncryptedListing({
      title: parsed.data.title,
      description: parsed.data.description,
      category: parsed.data.category,
      creatorAddress: parsed.data.creatorAddress,
      priceTokens: parsed.data.priceTokens,
      tokenSymbol: parsed.data.tokenSymbol.toUpperCase(),
      fileName: parsed.data.fileName,
      content: parsed.data.content,
    });

    return NextResponse.json({ listing }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to encrypt and list dataset.' },
      { status: 500 }
    );
  }
}
