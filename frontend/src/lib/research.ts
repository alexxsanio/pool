export type ResearchSettings = {
  breadth: number;
  depth: number;
  essayLength: number;
};

export type SearchRequest = {
  search_term: string;
  k: number;
  sub_summary_tokens: number;
  max_summary_tokens: number;
};

export type SourceResult = {
  title: string;
  url: string;
  description: string;
  summary: string | null;
  status: "ok" | "failed";
  error: string | null;
};

export type SearchResponse = {
  search_term: string;
  result_count: number;
  summarized_count: number;
  results: SourceResult[];
  summary: string | null;
  unpaired_hrefs?: string[];
};

// FastAPI's current response: a summary and its source metadata form one record.
export type SubSummary = {
  title: string;
  href: string;
  body: string;
  summary: string | null;
};

export type MetaSearchResponse = {
  search_term: string;
  result_count: number;
  summarized_results: SubSummary[];
  summary: string | null;
};

export const DEFAULT_SETTINGS: ResearchSettings = {
  breadth: 5, depth: 110, essayLength: 600,
};

export const LIMITS = {
  breadth: { min: 1, max: 10 },
  depth: { min: 25, max: 375 },
  essayLength: { min: 25, max: 1500 },
};

export function wordsToTokens(words: number): number {
  return Math.ceil(words * 4 / 3);
}

export function buildRequest(topic: string, settings: ResearchSettings): SearchRequest {
  const search_term = topic.trim();
  if (!search_term || search_term.length > 500) {
    throw new Error("Enter a topic between 1 and 500 characters.");
  }
  for (const key of Object.keys(LIMITS) as (keyof ResearchSettings)[]) {
    const { min, max } = LIMITS[key];
    if (!Number.isInteger(settings[key]) || settings[key] < min || settings[key] > max) {
      throw new Error(`${key} must be a whole number between ${min} and ${max}.`);
    }
  }
  return {
    search_term,
    k: settings.breadth,
    sub_summary_tokens: wordsToTokens(settings.depth),
    max_summary_tokens: wordsToTokens(settings.essayLength),
  };
}

export function isSearchRequest(value: unknown): value is SearchRequest {
  if (!value || typeof value !== "object") return false;
  const data = value as Record<string, unknown>;
  const integerIn = (v: unknown, min: number, max: number) =>
    typeof v === "number" && Number.isInteger(v) && v >= min && v <= max;
  return typeof data.search_term === "string" && data.search_term.trim().length > 0 &&
    data.search_term.length <= 500 && integerIn(data.k, 1, 10) &&
    integerIn(data.sub_summary_tokens, 30, 500) && integerIn(data.max_summary_tokens, 30, 2000);
}

export function safeSourceUrl(value: string): string | undefined {
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) ? url.href : undefined;
  } catch {
    return undefined;
  }
}

export function errorMessage(data: unknown, fallback: string): string {
  if (!data || typeof data !== "object") return fallback;
  const { detail } = data as { detail?: unknown };
  if (typeof detail === "string") return detail;
  if (detail && typeof detail === "object" && "message" in detail &&
    typeof detail.message === "string") return detail.message;
  if (Array.isArray(detail)) {
    const messages = detail.map(item => {
      if (!item || typeof item !== "object") return "";
      return typeof item.msg === "string" ? item.msg : "";
    }).filter(Boolean);
    if (messages.length) return messages.join("; ");
  }
  return fallback;
}

export function isSourceResult(value: unknown): value is SourceResult {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return typeof v.title === "string" && typeof v.url === "string" &&
    typeof v.description === "string" && (v.summary === null || typeof v.summary === "string") &&
    (v.status === "ok" || v.status === "failed") && (v.error === null || typeof v.error === "string");
}

export function isSearchResponse(value: unknown): value is SearchResponse {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return typeof v.search_term === "string" && typeof v.result_count === "number" &&
    typeof v.summarized_count === "number" && Array.isArray(v.results) &&
    v.results.every(isSourceResult) && (v.summary === null || typeof v.summary === "string");
}

export function isSubSummary(value: unknown): value is SubSummary {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return typeof v.title === "string" && typeof v.href === "string" &&
    typeof v.body === "string" &&
    (v.summary === null || typeof v.summary === "string");
}

export function isMetaSearchResponse(value: unknown): value is MetaSearchResponse {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return typeof v.search_term === "string" && typeof v.result_count === "number" &&
    Number.isInteger(v.result_count) && v.result_count >= 0 &&
    Array.isArray(v.summarized_results) && v.summarized_results.every(isSubSummary) &&
    (v.summary === null || typeof v.summary === "string");
}

export function normalizeSubSummary(source: SubSummary): SourceResult {
  const summary = source.summary?.trim() ? source.summary : null;
  return {
    title: source.title,
    url: source.href,
    description: source.body,
    summary,
    status: summary ? "ok" : "failed",
    error: summary ? null : "No summary was returned.",
  };
}

export function normalizeSearchResponse(value: unknown): SearchResponse | null {
  if (isMetaSearchResponse(value)) {
    const results = value.summarized_results.map(normalizeSubSummary);
    return {
      search_term: value.search_term,
      result_count: value.result_count,
      summarized_count: results.filter(source => source.status === "ok").length,
      results,
      summary: value.summary,
    };
  }
  if (isSearchResponse(value)) return value; // Preserve the previous API format.
  if (!value || typeof value !== "object") return null;
  const v = value as Record<string, unknown>;
  if (
    typeof v.search_term !== "string" ||
    typeof v.result_count !== "number" ||
    !Number.isInteger(v.result_count) || v.result_count < 0 ||
    !Array.isArray(v.summarized_results) ||
    !v.summarized_results.every(item => item === null || typeof item === "string") ||
    !Array.isArray(v.hrefs) ||
    !v.hrefs.every(item => typeof item === "string") ||
    (v.summary !== null && typeof v.summary !== "string")
  ) return null;

  const summaries = v.summarized_results as (string | null)[];
  const hrefs = v.hrefs as string[];
  const aligned = summaries.length === hrefs.length;

  const results: SourceResult[] = summaries.map((item, index) => {
    const summary = item?.trim() ? item : null;
    const url = aligned ? hrefs[index] : "";
    return {
      title: `Source ${index + 1}`,
      url, description: "", summary,
      status: summary ? "ok" : "failed",
      error: summary ? null : "No summary was returned.",
    };
  });
  return {
    search_term: v.search_term,
    result_count: v.result_count,
    summarized_count: results.filter(source => source.status === "ok").length,
    results,
    summary: v.summary,
    // Unequal arrays may mean the backend skipped a failed page.
    // Never guess which summary belongs to which URL.
    ...(!aligned ? { unpaired_hrefs: hrefs } : {}),
  };
}
