import crypto from 'node:crypto';
import type {
  ComputationRequest,
  ComputationType,
  DatasetSchemaSummary,
  DecryptedComputationResult,
  FileFormat,
} from './types';

interface ServerKeyPair {
  publicKeyPem: string;
  privateKeyPem: string;
  fingerprint: string;
  createdAt: string;
}

const globalForCrypto = globalThis as unknown as {
  __primusServerKeyPair?: ServerKeyPair;
};

export function getServerKeyPair(): ServerKeyPair {
  if (!globalForCrypto.__primusServerKeyPair) {
    const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', {
      modulusLength: 2048,
      publicKeyEncoding: { type: 'spki', format: 'pem' },
      privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
    });

    const fingerprint = crypto
      .createHash('sha256')
      .update(publicKey)
      .digest('hex')
      .slice(0, 16);

    globalForCrypto.__primusServerKeyPair = {
      publicKeyPem: publicKey,
      privateKeyPem: privateKey,
      fingerprint,
      createdAt: new Date().toISOString(),
    };
  }
  return globalForCrypto.__primusServerKeyPair;
}

export function encryptWithAesGcm(plaintext: string) {
  const key = crypto.randomBytes(32); // 256-bit key K
  const iv = crypto.randomBytes(12); // 96-bit GCM nonce
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);

  const encrypted = Buffer.concat([
    cipher.update(plaintext, 'utf8'),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();
  const ciphertextHash = crypto
    .createHash('sha256')
    .update(encrypted)
    .digest('hex');

  return {
    encryptedContent: encrypted.toString('base64'),
    iv: iv.toString('base64'),
    authTag: authTag.toString('base64'),
    symmetricKeyHex: key.toString('hex'),
    ciphertextHash,
    ivPreview: iv.toString('hex').slice(0, 16),
    authTagPreview: authTag.toString('hex').slice(0, 16),
  };
}

export function decryptWithAesGcm(params: {
  encryptedContent: string;
  iv: string;
  authTag: string;
  symmetricKeyHex: string;
}): string {
  const key = Buffer.from(params.symmetricKeyHex, 'hex');
  const iv = Buffer.from(params.iv, 'base64');
  const authTag = Buffer.from(params.authTag, 'base64');
  const encrypted = Buffer.from(params.encryptedContent, 'base64');

  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(authTag);

  const decrypted = Buffer.concat([
    decipher.update(encrypted),
    decipher.final(),
  ]);

  return decrypted.toString('utf8');
}

export function computeJwkFingerprint(jwk: JsonWebKey): string {
  const canonical = JSON.stringify({
    kty: jwk.kty,
    n: jwk.n,
    e: jwk.e,
  });
  return crypto.createHash('sha256').update(canonical).digest('hex').slice(0, 16);
}

/**
 * Encrypts a JSON result payload using a hybrid RSA-OAEP(SHA-256) + AES-256-GCM envelope
 * when payload exceeds direct RSA-OAEP block size (~190 bytes for 2048-bit RSA-SHA256),
 * or direct RSA-OAEP when small. We always use a clean hybrid envelope so arbitrary
 * computation outputs decrypt reliably in the browser Web Crypto API.
 */
export function encryptResultForBuyer(
  payload: DecryptedComputationResult,
  buyerPublicKeyJwk: JsonWebKey
): {
  encryptedResultBase64: string;
  encryptedKeyAlgorithm: string;
  resultHash: string;
} {
  const publicKey = crypto.createPublicKey({
    key: buyerPublicKeyJwk as crypto.JsonWebKey,
    format: 'jwk',
  });

  const plaintextBuffer = Buffer.from(JSON.stringify(payload), 'utf8');
  const ephemeralKey = crypto.randomBytes(32);
  const iv = crypto.randomBytes(12);

  const cipher = crypto.createCipheriv('aes-256-gcm', ephemeralKey, iv);
  const ciphertext = Buffer.concat([
    cipher.update(plaintextBuffer),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();

  // Encrypt the ephemeral AES key using the buyer's RSA-OAEP SHA-256 public key
  const wrappedKey = crypto.publicEncrypt(
    {
      key: publicKey,
      padding: crypto.constants.RSA_PKCS1_OAEP_PADDING,
      oaepHash: 'sha256',
    },
    ephemeralKey
  );

  // Combine ciphertext + authTag so Web Crypto API AES-GCM decrypt handles it natively
  const combinedCiphertext = Buffer.concat([ciphertext, authTag]);

  const envelope = {
    v: 1,
    alg: 'RSA-OAEP-256+AES-256-GCM',
    wrappedKey: wrappedKey.toString('base64'),
    iv: iv.toString('base64'),
    ciphertext: combinedCiphertext.toString('base64'),
  };

  const envelopeJson = JSON.stringify(envelope);
  const encryptedResultBase64 = Buffer.from(envelopeJson, 'utf8').toString('base64');
  const resultHash = crypto
    .createHash('sha256')
    .update(plaintextBuffer)
    .digest('hex');

  return {
    encryptedResultBase64,
    encryptedKeyAlgorithm: 'RSA-OAEP-256 + AES-256-GCM',
    resultHash,
  };
}

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  result.push(current.trim());
  return result;
}

export function parseCsv(content: string): {
  columns: string[];
  rows: Array<Record<string, string>>;
} {
  const lines = content
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length === 0) {
    return { columns: [], rows: [] };
  }

  const columns = parseCsvLine(lines[0]).map((c, idx) => c || `column_${idx + 1}`);
  const rows: Array<Record<string, string>> = [];

  for (let i = 1; i < lines.length; i++) {
    const values = parseCsvLine(lines[i]);
    const record: Record<string, string> = {};
    columns.forEach((col, idx) => {
      record[col] = values[idx] ?? '';
    });
    rows.push(record);
  }

  return { columns, rows };
}

export function parseJsonRecords(content: string): {
  columns: string[];
  rows: Array<Record<string, unknown>>;
} {
  const parsed = JSON.parse(content) as unknown;
  let arr: Array<Record<string, unknown>> = [];

  if (Array.isArray(parsed)) {
    arr = parsed.map((item) =>
      item && typeof item === 'object' ? (item as Record<string, unknown>) : { value: item }
    );
  } else if (parsed && typeof parsed === 'object') {
    const obj = parsed as Record<string, unknown>;
    const firstArrayKey = Object.keys(obj).find((k) => Array.isArray(obj[k]));
    if (firstArrayKey) {
      const nested = obj[firstArrayKey] as unknown[];
      arr = nested.map((item) =>
        item && typeof item === 'object' ? (item as Record<string, unknown>) : { value: item }
      );
    } else {
      arr = [obj];
    }
  } else {
    arr = [{ value: parsed }];
  }

  const colSet = new Set<string>();
  arr.slice(0, 100).forEach((row) => {
    Object.keys(row).forEach((k) => colSet.add(k));
  });

  return { columns: Array.from(colSet), rows: arr };
}

function detectNumericValues(rows: Array<Record<string, unknown>>, col: string): number[] {
  const nums: number[] = [];
  for (const row of rows) {
    const raw = row[col];
    if (raw === null || raw === undefined || raw === '') continue;
    const cleaned = typeof raw === 'string' ? raw.replace(/[$,\s%]/g, '') : raw;
    const num = Number(cleaned);
    if (!Number.isNaN(num) && Number.isFinite(num)) {
      nums.push(num);
    }
  }
  return nums;
}

export function detectFileFormat(fileName: string, content: string): FileFormat {
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.json')) return 'json';
  if (lower.endsWith('.csv')) return 'csv';

  const trimmed = content.trim();
  if (
    (trimmed.startsWith('{') && trimmed.endsWith('}')) ||
    (trimmed.startsWith('[') && trimmed.endsWith(']'))
  ) {
    try {
      JSON.parse(trimmed);
      return 'json';
    } catch {
      // fall through
    }
  }

  const firstLine = trimmed.split('\n')[0] || '';
  if (firstLine.includes(',') && trimmed.split('\n').length > 1) {
    return 'csv';
  }

  return 'txt';
}

export function analyzeDataset(
  fileName: string,
  content: string
): {
  schema: DatasetSchemaSummary;
  availableComputations: ComputationType[];
} {
  const format = detectFileFormat(fileName, content);
  const byteSize = Buffer.byteLength(content, 'utf8');

  if (format === 'csv') {
    const { columns, rows } = parseCsv(content);
    const numericColumns = columns.filter((col) => {
      const nums = detectNumericValues(rows, col);
      return nums.length > 0 && nums.length >= Math.ceil(rows.length * 0.5);
    });

    const available: ComputationType[] = ['count_rows', 'extract_field'];
    if (numericColumns.length > 0) {
      available.push('sum_column', 'avg_column', 'min_max_column');
    }
    available.push('keyword_count');

    return {
      schema: {
        format,
        recordCount: rows.length,
        columns,
        numericColumns,
        byteSize,
      },
      availableComputations: available,
    };
  }

  if (format === 'json') {
    const { columns, rows } = parseJsonRecords(content);
    const numericColumns = columns.filter((col) => {
      const nums = detectNumericValues(rows, col);
      return nums.length > 0 && nums.length >= Math.ceil(rows.length * 0.5);
    });

    const available: ComputationType[] = ['count_rows', 'extract_field'];
    if (numericColumns.length > 0) {
      available.push('sum_column', 'avg_column', 'min_max_column');
    }
    available.push('keyword_count');

    return {
      schema: {
        format,
        recordCount: rows.length,
        columns,
        numericColumns,
        byteSize,
      },
      availableComputations: available,
    };
  }

  const lines = content
    .replace(/\r\n/g, '\n')
    .split('\n')
    .filter((l) => l.trim().length > 0);

  return {
    schema: {
      format: 'txt',
      recordCount: lines.length,
      columns: ['line'],
      numericColumns: [],
      byteSize,
    },
    availableComputations: ['count_rows', 'keyword_count', 'extract_field'],
  };
}

export function formatComputationLabel(req: ComputationRequest): string {
  switch (req.type) {
    case 'count_rows':
      return 'Count total records';
    case 'sum_column':
      return `Sum of "${req.targetField || 'value'}"`;
    case 'avg_column':
      return `Average of "${req.targetField || 'value'}"`;
    case 'min_max_column':
      return `Min / Max of "${req.targetField || 'value'}"`;
    case 'extract_field':
      return `Extract "${req.targetField || 'field'}" summary`;
    case 'keyword_count':
      return `Keyword occurrences ("${req.keyword || 'target'}")`;
  }
}

export function runComputation(params: {
  listingId: string;
  listingTitle: string;
  format: FileFormat;
  plaintext: string;
  request: ComputationRequest;
}): DecryptedComputationResult {
  const { listingId, listingTitle, format, plaintext, request } = params;

  let rows: Array<Record<string, unknown>> = [];
  let columns: string[] = [];

  if (format === 'csv') {
    const parsed = parseCsv(plaintext);
    columns = parsed.columns;
    rows = parsed.rows;
  } else if (format === 'json') {
    const parsed = parseJsonRecords(plaintext);
    columns = parsed.columns;
    rows = parsed.rows;
  } else {
    const lines = plaintext
      .replace(/\r\n/g, '\n')
      .split('\n')
      .filter((l) => l.trim().length > 0);
    columns = ['line'];
    rows = lines.map((line, index) => ({ lineNumber: index + 1, line }));
  }

  const notice =
    'Demo Simulation — server-side computation, not real FHE. Buyer result is encrypted end-to-end with your RSA-OAEP public key.';

  if (request.type === 'count_rows') {
    const wordCount =
      format === 'txt' ? plaintext.trim().split(/\s+/).filter(Boolean).length : undefined;

    return {
      listingId,
      listingTitle,
      computation: request,
      summary: `Evaluated ${rows.length} total records across ${columns.length} field(s).`,
      value:
        format === 'txt'
          ? { totalLines: rows.length, totalWords: wordCount ?? 0 }
          : { totalRecords: rows.length, columns },
      recordsEvaluated: rows.length,
      computedAt: new Date().toISOString(),
      simulationNotice: notice,
    };
  }

  if (request.type === 'keyword_count') {
    const keyword = (request.keyword || '').trim();
    if (!keyword) {
      return {
        listingId,
        listingTitle,
        computation: request,
        summary: 'No keyword was supplied for matching.',
        value: { keyword: '', matches: 0, matchingRecords: 0 },
        recordsEvaluated: rows.length,
        computedAt: new Date().toISOString(),
        simulationNotice: notice,
      };
    }

    const needle = keyword.toLowerCase();
    let totalMatches = 0;
    let matchingRecords = 0;

    for (const row of rows) {
      const hay = JSON.stringify(row).toLowerCase();
      let idx = 0;
      let rowHits = 0;
      while ((idx = hay.indexOf(needle, idx)) !== -1) {
        rowHits++;
        idx += needle.length;
      }
      if (rowHits > 0) {
        matchingRecords++;
        totalMatches += rowHits;
      }
    }

    return {
      listingId,
      listingTitle,
      computation: request,
      summary: `Found ${totalMatches} occurrence(s) of "${keyword}" across ${matchingRecords} record(s).`,
      value: { keyword, totalMatches, matchingRecords, totalRecords: rows.length },
      recordsEvaluated: rows.length,
      computedAt: new Date().toISOString(),
      simulationNotice: notice,
    };
  }

  if (
    request.type === 'sum_column' ||
    request.type === 'avg_column' ||
    request.type === 'min_max_column'
  ) {
    const targetField =
      request.targetField && columns.includes(request.targetField)
        ? request.targetField
        : columns.find((col) => detectNumericValues(rows, col).length > 0) || columns[0];

    const nums = detectNumericValues(rows, targetField);
    if (nums.length === 0) {
      return {
        listingId,
        listingTitle,
        computation: request,
        summary: `No numeric values detected in field "${targetField}".`,
        value: { field: targetField, count: 0 },
        recordsEvaluated: rows.length,
        computedAt: new Date().toISOString(),
        simulationNotice: notice,
      };
    }

    const sum = nums.reduce((acc, n) => acc + n, 0);
    const avg = sum / nums.length;
    const min = Math.min(...nums);
    const max = Math.max(...nums);

    if (request.type === 'sum_column') {
      const rounded = Number(sum.toFixed(4));
      return {
        listingId,
        listingTitle,
        computation: { ...request, targetField },
        summary: `Sum of "${targetField}" across ${nums.length} numeric records is ${rounded.toLocaleString()}.`,
        value: { field: targetField, sum: rounded, numericCount: nums.length },
        recordsEvaluated: rows.length,
        computedAt: new Date().toISOString(),
        simulationNotice: notice,
      };
    }

    if (request.type === 'avg_column') {
      const rounded = Number(avg.toFixed(4));
      return {
        listingId,
        listingTitle,
        computation: { ...request, targetField },
        summary: `Average of "${targetField}" across ${nums.length} numeric records is ${rounded.toLocaleString()}.`,
        value: { field: targetField, average: rounded, numericCount: nums.length },
        recordsEvaluated: rows.length,
        computedAt: new Date().toISOString(),
        simulationNotice: notice,
      };
    }

    return {
      listingId,
      listingTitle,
      computation: { ...request, targetField },
      summary: `Field "${targetField}" spans from ${min.toLocaleString()} to ${max.toLocaleString()}.`,
      value: {
        field: targetField,
        min: Number(min.toFixed(4)),
        max: Number(max.toFixed(4)),
        range: Number((max - min).toFixed(4)),
        numericCount: nums.length,
      },
      recordsEvaluated: rows.length,
      computedAt: new Date().toISOString(),
      simulationNotice: notice,
    };
  }

  // extract_field: returns only distinct summary counts and up to 5 non-raw aggregate samples
  const targetField =
    request.targetField && columns.includes(request.targetField)
      ? request.targetField
      : columns[0] || 'line';

  const freqMap = new Map<string, number>();
  let nonEmpty = 0;

  for (const row of rows) {
    const val = row[targetField];
    if (val !== null && val !== undefined && String(val).trim() !== '') {
      nonEmpty++;
      const strVal = String(val).trim();
      freqMap.set(strVal, (freqMap.get(strVal) || 0) + 1);
    }
  }

  const distribution = Array.from(freqMap.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([value, count]) => ({ value, count }));

  return {
    listingId,
    listingTitle,
    computation: { ...request, targetField },
    summary: `Extracted ${freqMap.size} distinct value(s) from "${targetField}" (${nonEmpty} populated records).`,
    value: {
      field: targetField,
      nonEmptyCount: nonEmpty,
      uniqueValues: freqMap.size,
      topDistribution: distribution,
    },
    recordsEvaluated: rows.length,
    computedAt: new Date().toISOString(),
    simulationNotice: notice,
  };
}
