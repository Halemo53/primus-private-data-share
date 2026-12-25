export type FileFormat = 'csv' | 'json' | 'txt';

export type DatasetCategory = 'Finance' | 'Healthcare' | 'Supply Chain' | 'Research';

export type ComputationType =
  | 'count_rows'
  | 'sum_column'
  | 'avg_column'
  | 'min_max_column'
  | 'extract_field'
  | 'keyword_count';

export interface ComputationRequest {
  type: ComputationType;
  targetField?: string;
  keyword?: string;
  rowIndex?: number;
}

export interface DatasetSchemaSummary {
  format: FileFormat;
  recordCount: number;
  columns: string[];
  numericColumns: string[];
  byteSize: number;
}

export interface PublicListing {
  id: string;
  title: string;
  description: string;
  category: DatasetCategory;
  creatorAddress: string;
  priceTokens: number;
  tokenSymbol: string;
  fileName: string;
  imageUrl: string;
  schema: DatasetSchemaSummary;
  availableComputations: ComputationType[];
  ciphertextHash: string;
  ivPreview: string;
  authTagPreview: string;
  salesCount: number;
  createdAt: string;
}

export interface StoredListing extends PublicListing {
  // Server-only encrypted envelope; never returned verbatim in API responses.
  encryptedContent: string;
  iv: string;
  authTag: string;
  symmetricKeyHex: string;
}

export interface AttestationPayload {
  mode: 'simulated' | 'live';
  attestationId: string;
  txHash: string;
  payerAddress: string;
  recipientAddress: string;
  amountTokens: number;
  tokenSymbol: string;
  listingId: string;
  paymentStatus: 'CONFIRMED' | 'PENDING' | 'FAILED';
  requestUrl: string;
  responseResolves: Array<{
    keyName: string;
    parseType: string;
    parsePath: string;
  }>;
  data: string;
  attConditions: string;
  timestamp: number;
  attestors: Array<{
    attestorAddr: string;
    url: string;
  }>;
  signatures: string[];
  rawPrimusAttestation?: Record<string, unknown>;
}

export interface PurchaseRecord {
  id: string;
  listingId: string;
  listingTitle: string;
  category: DatasetCategory;
  buyerAddress: string;
  creatorAddress: string;
  priceTokens: number;
  tokenSymbol: string;
  computation: ComputationRequest;
  computationLabel: string;
  buyerPublicKeyFingerprint: string;
  // Base64 RSA-OAEP ciphertext encrypted specifically for the buyer's public key
  encryptedResultBase64: string;
  encryptedKeyAlgorithm: string;
  resultHash: string;
  attestation: AttestationPayload;
  attestationVerified: boolean;
  createdAt: string;
}

export interface SaleSummary {
  purchaseId: string;
  listingId: string;
  listingTitle: string;
  buyerAddress: string;
  priceTokens: number;
  tokenSymbol: string;
  computationLabel: string;
  attestationVerified: boolean;
  attestationId: string;
  createdAt: string;
}

export interface DecryptedComputationResult {
  listingId: string;
  listingTitle: string;
  computation: ComputationRequest;
  summary: string;
  value: string | number | Record<string, unknown> | Array<unknown>;
  recordsEvaluated: number;
  computedAt: string;
  simulationNotice: string;
}

export interface VerificationResult {
  valid: boolean;
  mode: 'simulated' | 'live';
  reason: string;
  checks: Array<{
    label: string;
    passed: boolean;
    detail: string;
  }>;
  summary?: {
    attestationId: string;
    paymentStatus: string;
    txHash: string;
    payerAddress: string;
    recipientAddress: string;
    amountTokens: number;
    tokenSymbol: string;
    listingId: string;
    timestamp: string;
    signerAddress: string;
  };
}
