import { test } from "node:test";
import assert from "node:assert/strict";
import { buildRequest, DEFAULT_SETTINGS, isSearchRequest, safeSourceUrl, isSearchResponse, normalizeSearchResponse, errorMessage } from "../src/lib/research.ts";
test("default payload matches FastAPI request", () => {
  assert.deepEqual(buildRequest("  River restoration  ", DEFAULT_SETTINGS), {
    search_term: "River restoration", k: 5, sub_summary_tokens: 147, max_summary_tokens: 800,
  });
});
test("maximum word targets respect backend limits", () => {
  const body = buildRequest("test", { breadth: 10, depth: 375, essayLength: 1500 });
  assert.equal(body.sub_summary_tokens, 500);
  assert.equal(body.max_summary_tokens, 2000);
  assert.ok(isSearchRequest(body));
});
test("invalid prompt and numeric values are rejected", () => {
  assert.throws(() => buildRequest(" ", DEFAULT_SETTINGS));
  assert.throws(() => buildRequest("test", { ...DEFAULT_SETTINGS, breadth: 11 }));
  assert.throws(() => buildRequest("test", { ...DEFAULT_SETTINGS, depth: NaN }));
  assert.throws(() => buildRequest("test", { ...DEFAULT_SETTINGS, essayLength: 10 }));
});
test("source links only allow http(s)", () => {
  assert.equal(safeSourceUrl("javascript:alert(1)"), undefined);
  assert.equal(safeSourceUrl("https://example.com"), "https://example.com/");
});
test("response shape and errors", () => {
  assert.ok(isSearchResponse({search_term:"test",result_count:1,summarized_count:1,summary:"Essay",results:[{title:"Source",url:"https://example.com",description:"Snippet",summary:"Summary",status:"ok",error:null}]}));
  assert.equal(isSearchResponse({summary:"Essay"}), false);
  assert.equal(errorMessage({detail:{message:"Synthesis failed"}},"Fallback"), "Synthesis failed");
});

test("new API pairs summaries with matching hrefs and keeps the essay", () => {
  const result = normalizeSearchResponse({
    search_term: "test", result_count: 2,
    summarized_results: ["First summary", "Second summary"],
    hrefs: ["https://example.com/one", "https://example.org/two"],
    summary: "Final essay",
  });
  assert.equal(result?.summary, "Final essay");
  assert.equal(result?.summarized_count, 2);
  assert.equal(result?.results[1].url, "https://example.org/two");
  assert.equal(result?.results[1].summary, "Second summary");
  assert.equal(result?.unpaired_hrefs, undefined);
});
test("mismatched arrays do not misattribute summaries", () => {
  const result = normalizeSearchResponse({
    search_term: "test", result_count: 2,
    summarized_results: ["One summary"],
    hrefs: ["https://example.com/one", "https://example.com/two"],
    summary: "Final essay",
  });
  assert.equal(result?.results[0].url, "");
  assert.equal(result?.unpaired_hrefs?.length, 2);
});
test("null summaries keep their position", () => {
  const result = normalizeSearchResponse({
    search_term: "test", result_count: 2,
    summarized_results: [null, "Second summary"],
    hrefs: ["https://example.com/one", "https://example.com/two"],
    summary: "Final essay",
  });
  assert.equal(result?.summarized_count, 1);
  assert.equal(result?.results[0].status, "failed");
  assert.equal(result?.results[1].url, "https://example.com/two");
});
test("previous API format remains compatible", () => {
  const old = {search_term:"test",result_count:1,summarized_count:1,summary:"Essay",results:[{title:"Source",url:"https://example.com",description:"Snippet",summary:"Summary",status:"ok",error:null}]};
  assert.deepEqual(normalizeSearchResponse(old), old);
});

test("current API works without hrefs or summarized_count", () => {
  const data = {
    search_term: "Flood forecasting", result_count: 2,
    summarized_results: [
      {title: "Flood forecasting with GNNs", href: "https://example.org/flood", body: "Search snippet", summary: "Summary of forecasting research."},
      {title: "Unavailable", href: "https://example.org/unavailable", body: "", summary: null},
    ],
    summary: "Final essay",
  };
  const result = normalizeSearchResponse(data);
  assert.ok(result);
  assert.equal(result.summarized_count, 1);
  assert.equal(result.results[0].title, data.summarized_results[0].title);
  assert.equal(result.results[0].url, "https://example.org/flood");
  assert.equal(result.results[0].description, "Search snippet");
  assert.equal(result.results[0].summary, "Summary of forecasting research.");
  assert.equal(result.results[1].status, "failed");
  assert.equal(result.summary, "Final essay");
});
test("empty current API response is allowed without separate hrefs", () => {
  const result = normalizeSearchResponse({search_term:"Test",result_count:0,summarized_results:[],summary:null});
  assert.ok(result);
  assert.equal(result.summarized_count, 0);
  assert.deepEqual(result.results, []);
});
test("malformed structured source is rejected", () => {
  assert.equal(normalizeSearchResponse({search_term:"Test",result_count:1,summarized_results:[{title:"Missing href",body:"Snippet",summary:"Summary"}],summary:"Essay"}), null);
});
