import crypto from 'node:crypto';
import { analyzeDataset, encryptWithAesGcm } from './crypto-server';
import type {
  DatasetCategory,
  PublicListing,
  PurchaseRecord,
  SaleSummary,
  StoredListing,
} from './types';

interface PrimusMemoryStore {
  listings: Map<string, StoredListing>;
  purchases: PurchaseRecord[];
  seeded: boolean;
}

const globalForStore = globalThis as unknown as {
  __primusMemoryStore?: PrimusMemoryStore;
};

const SEED_DATASETS: Array<{
  id: string;
  title: string;
  description: string;
  category: DatasetCategory;
  creatorAddress: string;
  priceTokens: number;
  tokenSymbol: string;
  fileName: string;
  imageUrl: string;
  createdAt: string;
  content: string;
}> = [
  {
    id: 'ds-settlement-q4',
    title: 'EU Cross-Border Settlement Ledger',
    description:
      'Anonymized B2B clearinghouse settlement rows across SEPA corridors for Q4 treasury modeling. Buyers can run sums, averages, min/max bounds, or corridor frequency counts without downloading raw counterparties.',
    category: 'Finance',
    creatorAddress: '0x7a3B91c4D2E8F04B12a6c9d0E3F8A21C5b4d8E10',
    priceTokens: 25,
    tokenSymbol: 'USDC',
    fileName: 'eu_settlement_q4.csv',
    imageUrl: '/images/dataset-financial.jpg',
    createdAt: '2026-12-18T14:20:00.000Z',
    content: [
      'tx_id,corridor,settlement_eur,fee_bps,risk_tier,status',
      'SEPA-1041,DE-FR,48200.50,12,low,settled',
      'SEPA-1042,NL-ES,19450.00,15,low,settled',
      'SEPA-1043,DE-IT,92100.75,11,medium,settled',
      'SEPA-1044,FR-BE,15800.00,14,low,settled',
      'SEPA-1045,CH-DE,124500.25,9,low,settled',
      'SEPA-1046,AT-FR,31200.00,16,medium,settled',
      'SEPA-1047,ES-PT,22980.40,13,low,settled',
      'SEPA-1048,DE-NL,76340.00,10,low,settled',
      'SEPA-1049,IT-CH,64800.90,14,medium,settled',
      'SEPA-1050,FR-ES,41120.00,12,low,settled',
      'SEPA-1051,BE-NL,28750.60,11,low,settled',
      'SEPA-1052,DE-CH,158900.00,8,low,settled',
    ].join('\n'),
  },
  {
    id: 'ds-clinical-cohort',
    title: 'Phase II Cardiac Biomarker Cohort',
    description:
      'Structured JSON registry of anonymized trial cohort outcomes and dosage cohorts. Ideal for computing summary biomarker averages and distribution checks without exposing patient-level rows.',
    category: 'Healthcare',
    creatorAddress: '0x4E89c0B2F1a7D3e6C9B0A1F2E3D4C5B6A7980e22',
    priceTokens: 40,
    tokenSymbol: 'USDC',
    fileName: 'cardiac_cohort_phase2.json',
    imageUrl: '/images/dataset-genomic.jpg',
    createdAt: '2026-12-20T09:45:00.000Z',
    content: JSON.stringify(
      [
        { cohort_id: 'C-01', arm: 'control', dosage_mg: 0, delta_bp: -2.1, response_score: 54 },
        { cohort_id: 'C-02', arm: 'active_low', dosage_mg: 25, delta_bp: -7.4, response_score: 68 },
        { cohort_id: 'C-03', arm: 'active_low', dosage_mg: 25, delta_bp: -6.8, response_score: 65 },
        { cohort_id: 'C-04', arm: 'active_mid', dosage_mg: 50, delta_bp: -11.2, response_score: 79 },
        { cohort_id: 'C-05', arm: 'active_mid', dosage_mg: 50, delta_bp: -10.9, response_score: 76 },
        { cohort_id: 'C-06', arm: 'active_high', dosage_mg: 100, delta_bp: -14.6, response_score: 88 },
        { cohort_id: 'C-07', arm: 'active_high', dosage_mg: 100, delta_bp: -13.9, response_score: 84 },
        { cohort_id: 'C-08', arm: 'control', dosage_mg: 0, delta_bp: -1.8, response_score: 51 },
        { cohort_id: 'C-09', arm: 'active_mid', dosage_mg: 50, delta_bp: -12.1, response_score: 81 },
        { cohort_id: 'C-10', arm: 'active_high', dosage_mg: 100, delta_bp: -15.3, response_score: 91 },
      ],
      null,
      2
    ),
  },
  {
    id: 'ds-port-logistics',
    title: 'North Sea Freight Dwell Manifest',
    description:
      'Encrypted terminal manifest capturing container dwell hours, cargo classes, and berth turnaround metrics across four northern European ports for private benchmarking.',
    category: 'Supply Chain',
    creatorAddress: '0x91D2c4F8A0b7E3d6C2a5F9B8E1D4C7A6B3e20F44',
    priceTokens: 18,
    tokenSymbol: 'USDC',
    fileName: 'north_sea_dwell_manifest.csv',
    imageUrl: '/images/dataset-supply.jpg',
    createdAt: '2026-12-22T17:10:00.000Z',
    content: [
      'container_ref,port,cargo_class,dwell_hours,weight_tons,cleared',
      'NS-8801,Rotterdam,pharma,14.5,18.2,yes',
      'NS-8802,Hamburg,electronics,26.0,12.7,yes',
      'NS-8803,Antwerp,industrial,38.4,24.5,yes',
      'NS-8804,Rotterdam,textiles,19.2,11.0,yes',
      'NS-8805,Bremen,automotive,29.8,22.1,yes',
      'NS-8806,Hamburg,pharma,12.1,16.8,yes',
      'NS-8807,Antwerp,electronics,21.6,14.3,yes',
      'NS-8808,Rotterdam,industrial,31.0,26.4,yes',
      'NS-8809,Bremen,pharma,15.4,17.9,yes',
      'NS-8810,Hamburg,automotive,27.5,21.8,yes',
    ].join('\n'),
  },
];

function getStore(): PrimusMemoryStore {
  if (!globalForStore.__primusMemoryStore) {
    globalForStore.__primusMemoryStore = {
      listings: new Map(),
      purchases: [],
      seeded: false,
    };
  }

  const store = globalForStore.__primusMemoryStore;
  if (!store.seeded) {
    for (const seed of SEED_DATASETS) {
      const encrypted = encryptWithAesGcm(seed.content);
      const { schema, availableComputations } = analyzeDataset(seed.fileName, seed.content);

      const stored: StoredListing = {
        id: seed.id,
        title: seed.title,
        description: seed.description,
        category: seed.category,
        creatorAddress: seed.creatorAddress,
        priceTokens: seed.priceTokens,
        tokenSymbol: seed.tokenSymbol,
        fileName: seed.fileName,
        imageUrl: seed.imageUrl,
        schema,
        availableComputations,
        ciphertextHash: encrypted.ciphertextHash,
        ivPreview: encrypted.ivPreview,
        authTagPreview: encrypted.authTagPreview,
        salesCount: 0,
        createdAt: seed.createdAt,
        encryptedContent: encrypted.encryptedContent,
        iv: encrypted.iv,
        authTag: encrypted.authTag,
        symmetricKeyHex: encrypted.symmetricKeyHex,
      };
      store.listings.set(stored.id, stored);
    }
    store.seeded = true;
  }

  return store;
}

export function toPublicListing(stored: StoredListing): PublicListing {
  return {
    id: stored.id,
    title: stored.title,
    description: stored.description,
    category: stored.category,
    creatorAddress: stored.creatorAddress,
    priceTokens: stored.priceTokens,
    tokenSymbol: stored.tokenSymbol,
    fileName: stored.fileName,
    imageUrl: stored.imageUrl,
    schema: stored.schema,
    availableComputations: stored.availableComputations,
    ciphertextHash: stored.ciphertextHash,
    ivPreview: stored.ivPreview,
    authTagPreview: stored.authTagPreview,
    salesCount: stored.salesCount,
    createdAt: stored.createdAt,
  };
}

export function listPublicListings(): PublicListing[] {
  const store = getStore();
  return Array.from(store.listings.values())
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .map(toPublicListing);
}

export function getStoredListingById(id: string): StoredListing | undefined {
  return getStore().listings.get(id);
}

export function createEncryptedListing(params: {
  title: string;
  description: string;
  category: DatasetCategory;
  creatorAddress: string;
  priceTokens: number;
  tokenSymbol: string;
  fileName: string;
  content: string;
}): PublicListing {
  const store = getStore();
  const id = `ds-${crypto.randomBytes(5).toString('hex')}`;
  const encrypted = encryptWithAesGcm(params.content);
  const { schema, availableComputations } = analyzeDataset(params.fileName, params.content);

  const imageByCategory: Record<DatasetCategory, string> = {
    Finance: '/images/dataset-financial.jpg',
    Healthcare: '/images/dataset-genomic.jpg',
    'Supply Chain': '/images/dataset-supply.jpg',
    Research: '/images/hero-vault.jpg',
  };

  const stored: StoredListing = {
    id,
    title: params.title,
    description: params.description,
    category: params.category,
    creatorAddress: params.creatorAddress,
    priceTokens: params.priceTokens,
    tokenSymbol: params.tokenSymbol,
    fileName: params.fileName,
    imageUrl: imageByCategory[params.category],
    schema,
    availableComputations,
    ciphertextHash: encrypted.ciphertextHash,
    ivPreview: encrypted.ivPreview,
    authTagPreview: encrypted.authTagPreview,
    salesCount: 0,
    createdAt: new Date().toISOString(),
    encryptedContent: encrypted.encryptedContent,
    iv: encrypted.iv,
    authTag: encrypted.authTag,
    symmetricKeyHex: encrypted.symmetricKeyHex,
  };

  store.listings.set(stored.id, stored);
  return toPublicListing(stored);
}

export function recordPurchase(record: PurchaseRecord): PurchaseRecord {
  const store = getStore();
  store.purchases.unshift(record);
  const listing = store.listings.get(record.listingId);
  if (listing) {
    listing.salesCount += 1;
  }
  return record;
}

export function listPurchasesByBuyer(buyerAddress?: string): PurchaseRecord[] {
  const store = getStore();
  if (!buyerAddress) return store.purchases;
  const normalized = buyerAddress.toLowerCase();
  return store.purchases.filter((p) => p.buyerAddress.toLowerCase() === normalized);
}

export function listSalesForCreator(creatorAddress?: string): SaleSummary[] {
  const store = getStore();
  const filtered = creatorAddress
    ? store.purchases.filter(
        (p) => p.creatorAddress.toLowerCase() === creatorAddress.toLowerCase()
      )
    : store.purchases;

  return filtered.map((p) => ({
    purchaseId: p.id,
    listingId: p.listingId,
    listingTitle: p.listingTitle,
    buyerAddress: p.buyerAddress,
    priceTokens: p.priceTokens,
    tokenSymbol: p.tokenSymbol,
    computationLabel: p.computationLabel,
    attestationVerified: p.attestationVerified,
    attestationId: p.attestation.attestationId,
    createdAt: p.createdAt,
  }));
}
