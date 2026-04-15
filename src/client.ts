import {
  SourceVerifyError,
  type SubmitReferencesRequest,
  type SubmitReferencesResponse,
  type GetResultsRequest,
  type GetResultsResponse,
  type GetHistoryParams,
  type HistoryResponse,
  type BalanceResponse,
  type CancelVerificationRequest,
  type CancelResponse,
} from "./types.js";

const DEFAULT_BASE_URL = "https://sourceverify.ai";

export class SourceVerifyClient {
  private readonly baseUrl: string;
  private readonly apiKey: string;

  constructor(apiKey: string, baseUrl?: string) {
    this.apiKey = apiKey;
    this.baseUrl = (baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
  }

  private async request<T>(
    method: "GET" | "POST",
    path: string,
    body?: unknown
  ): Promise<T> {
    const url = `${this.baseUrl}${path}`;
    const headers: Record<string, string> = {
      Authorization: `Bearer ${this.apiKey}`,
      "Content-Type": "application/json",
    };

    const res = await fetch(url, {
      method,
      headers,
      body: body != null ? JSON.stringify(body) : undefined,
    });

    if (!res.ok) {
      let errorBody: unknown;
      try {
        errorBody = await res.json();
      } catch {
        errorBody = await res.text().catch(() => null);
      }

      const message =
        typeof errorBody === "object" &&
        errorBody !== null &&
        "error" in errorBody
          ? String((errorBody as { error: unknown }).error)
          : `HTTP ${res.status}`;

      throw new SourceVerifyError(message, res.status, errorBody);
    }

    return (await res.json()) as T;
  }

  async submitReferences(
    references: string[]
  ): Promise<SubmitReferencesResponse> {
    return this.request<SubmitReferencesResponse>(
      "POST",
      "/api/verify-reference",
      { references } satisfies SubmitReferencesRequest
    );
  }

  async getResults(jobIds: string[]): Promise<GetResultsResponse> {
    return this.request<GetResultsResponse>(
      "POST",
      "/api/verify-reference/results",
      { jobIds } satisfies GetResultsRequest
    );
  }

  async getBalance(): Promise<BalanceResponse> {
    return this.request<BalanceResponse>(
      "GET",
      "/api/verify-reference/balance"
    );
  }

  async getHistory(params?: GetHistoryParams): Promise<HistoryResponse> {
    const query = new URLSearchParams();
    if (params?.limit != null) query.set("limit", String(params.limit));
    if (params?.offset != null) query.set("offset", String(params.offset));
    const qs = query.toString();
    return this.request<HistoryResponse>(
      "GET",
      `/api/verify-reference/history${qs ? `?${qs}` : ""}`
    );
  }

  async cancelVerification(
    req: CancelVerificationRequest
  ): Promise<CancelResponse> {
    return this.request<CancelResponse>(
      "POST",
      "/api/verify-reference/cancel",
      req
    );
  }
}
