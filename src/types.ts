// ── Request types ──

export interface SubmitReferencesRequest {
  references: string[];
}

export interface GetResultsRequest {
  jobIds: string[];
}

export interface GetHistoryParams {
  limit?: number;
  offset?: number;
}

export interface CancelVerificationRequest {
  documentId?: string;
  jobIds?: string[];
}

// ── Response types ──

export interface SubmitReferencesResponse {
  jobIds: string[];
  documentId: string;
  message: string;
  tokensAvailable: number;
}

export type JobState =
  | "not-found"
  | "unauthorized"
  | "waiting"
  | "delayed"
  | "active"
  | "completed"
  | "failed";

export interface JobResult {
  id: string;
  state: JobState;
  result: VerificationResult | null;
  error: string | null;
  progress: unknown | null;
}

export interface GetResultsResponse {
  jobs: JobResult[];
}

export interface VerificationResult {
  status: string;
  message: string;
  reference?: string;
  field_results?: Record<string, string>;
  match_set_size?: number;
  contained_set_size?: number;
  verificationGraph?: unknown;
  title?: string;
  authors?: string[];
  year?: string;
  DOI?: string;
  url?: string;
  journal?: string;
  publisher?: string;
  [key: string]: unknown;
}

export interface BalanceResponse {
  subscriptionTokens: number;
  purchasedTokens: number;
  pendingTokens: number;
  totalAvailable: number;
  plan: string | null;
  context: "user" | "team";
  name: string | null;
  email?: string | null;
}

export interface HistoryReference {
  id: string;
  rawText: string;
  status: string;
  parsedData: unknown;
  verifiedAt: string | null;
}

export interface HistoryDocument {
  id: string;
  title: string;
  sourceType: string;
  status: string;
  referenceCount: number;
  createdAt: string;
  completedAt: string | null;
  references: HistoryReference[];
}

export interface HistoryResponse {
  documents: HistoryDocument[];
  pagination: {
    total: number;
    limit: number;
    offset: number;
    hasMore: boolean;
  };
}

export interface CancelResponse {
  success: boolean;
  cancelledJobs: number;
  refundedTokens: number;
  documentId: string | null;
  documentStatus: string | null;
}

// ── Error types ──

export class SourceVerifyError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number,
    public readonly responseBody?: unknown
  ) {
    super(message);
    this.name = "SourceVerifyError";
  }
}
