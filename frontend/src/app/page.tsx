"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  DEFAULT_SETTINGS, LIMITS, buildRequest, errorMessage, normalizeSearchResponse,
  isSourceResult, isSubSummary, normalizeSubSummary, safeSourceUrl, type SearchResponse, type SourceResult,
  type ResearchSettings,
} from "@/lib/research";

type SettingKey = keyof ResearchSettings;
const fields: { key: SettingKey; name: string; unit: string; description: string }[] = [
  { key: "breadth", name: "Search breadth", unit: "results", description: "Number of web results to research." },
  { key: "depth", name: "Search depth", unit: "words / result", description: "Target length of each source summary." },
  { key: "essayLength", name: "Research essay length", unit: "words", description: "Target length of the synthesized essay." },
];

function Markdown({ children }: { children: string }) {
  return <div className="prose"><ReactMarkdown remarkPlugins={[remarkGfm]} components={{
    a: ({ href, children }) => <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>,
  }}>{children}</ReactMarkdown></div>;
}

function SourceCard({ source }: { source: SourceResult }) {
  const [expanded, setExpanded] = useState(false);
  const summaryId = useId();
  const href = safeSourceUrl(source.url);
  return (
    <article className="source">
      <div className="source-head">
        <div>
          <div className="source-domain">{href ? new URL(href).hostname.replace(/^www\./, "") : "Source"}</div>
          <h3>{href ? <a href={href} target="_blank" rel="noopener noreferrer">{source.title || href} <span aria-hidden="true">↗</span></a> : source.title}</h3>
        </div>
        <span className={`status ${source.status}`}>{source.status === "ok" ? "Summarized" : "Unavailable"}</span>
      </div>
      {source.description && <p className="snippet">{source.description}</p>}
      {source.summary && <>
        <button
          type="button"
          className="summary-toggle"
          aria-expanded={expanded}
          aria-controls={summaryId}
          onClick={() => setExpanded(current => !current)}
        >
          {expanded ? "Collapse summary" : "Expand summary"}
          <span aria-hidden="true">{expanded ? "−" : "+"}</span>
        </button>
        <div id={summaryId} hidden={!expanded} className="expanded-summary">
          {expanded && <Markdown>{source.summary}</Markdown>}
        </div>
      </>}
      {source.error && <p className="source-error">{source.error}</p>}
    </article>
  );
}

function Sources({ sources, unpairedHrefs }: { sources: SourceResult[]; unpairedHrefs?: string[] }) {
  if (!sources.length && !unpairedHrefs) return null;
  return <section className="sources" aria-label="Research sources">
    <div className="section-heading"><h2>Source summaries</h2><span>{sources.length} results</span></div>
    {unpairedHrefs && <div className="source notice">
      <p>The backend returned different numbers of summaries and URLs, so the links are listed separately to avoid incorrect attribution.</p>
      {unpairedHrefs.length > 0 && <ul>{unpairedHrefs.map((url, i) => {
        const href = safeSourceUrl(url);
        return <li key={`${url}-${i}`}>{href ? <a href={href} target="_blank" rel="noopener noreferrer">{href} ↗</a> : url}</li>;
      })}</ul>}
    </div>}
    <div className="source-list">
      {sources.map((source, index) => <SourceCard source={source} key={`${source.url}-${index}`} />)}
    </div>
  </section>;
}

export default function Home() {
  const [topic, setTopic] = useState("");
  const [settings, setSettings] = useState<ResearchSettings>({ ...DEFAULT_SETTINGS });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<SearchResponse | null>(null);
  const [partial, setPartial] = useState<SourceResult[]>([]);
  const [copied, setCopied] = useState(false);
  const pending = useRef<AbortController | null>(null);
  const output = useRef<HTMLDivElement>(null);

  async function run(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending.current) return;
    let payload;
    try { payload = buildRequest(topic, settings); }
    catch (error) { setError(error instanceof Error ? error.message : "Invalid settings."); return; }

    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    setError("");
    setResult(null);
    setPartial([]);
    setCopied(false);

    try {
      const response = await fetch("/meta_search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      const data: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        const detail = (data as { detail?: { results?: unknown; summarized_results?: unknown } } | null)?.detail;
        if (Array.isArray(detail?.summarized_results)) {
          setPartial(detail.summarized_results.filter(isSubSummary).map(normalizeSubSummary));
        } else if (Array.isArray(detail?.results)) {
          setPartial(detail.results.filter(isSourceResult));
        }
        throw new Error(errorMessage(data, `Research failed (HTTP ${response.status}).`));
      }
      const normalized = normalizeSearchResponse(data);
      if (!normalized) throw new Error("Unexpected response from the backend. Check the API response schema.");
      setResult(normalized);
    } catch (error) {
      setError(controller.signal.aborted ? "Research cancelled in this browser. The backend may still be processing." : error instanceof Error ? error.message : "Could not complete research.");
    } finally {
      pending.current = null;
      setBusy(false);
      requestAnimationFrame(() => output.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
    }
  }

  async function copyEssay() {
    if (!result?.summary) return;
    try { await navigator.clipboard.writeText(result.summary); setCopied(true); }
    catch { setCopied(false); setError("Clipboard unavailable. Select the essay text to copy it manually."); }
  }

  return (
    <main>
      <header className="site-header"><div className="header-inner"><div className="brand"><span className="brand-symbol" aria-hidden="true">♓︎</span> pool</div><span className="header-label">Meta web research</span></div></header>
      <div className="workspace">
        <section className="intro">
          <h1>What are you curious about?</h1>
          <p>Enter what you want to learn today in any detail</p>
        </section>
        <form onSubmit={run} className="research-form">
          <div className="prompt-area">
            <label className="sr-only" htmlFor="topic">Research topic</label>
            <textarea id="topic" value={topic} onChange={e => setTopic(e.target.value)}
              placeholder="Explore a question, a topic, or an idea…" maxLength={500} required disabled={busy} />
            <div className="prompt-foot"><span>{topic.length}/500</span><span>Research topic</span></div>
          </div>
          <section className="settings" aria-label="Research settings">
            <div className="section-heading"><h2>Research settings</h2><button type="button" className="text-button" onClick={() => setSettings({ ...DEFAULT_SETTINGS })} disabled={busy}>Reset defaults</button></div>
            <div className="setting-grid">
              {fields.map(({ key, name, unit, description }) => (
                <div className="setting" key={key}>
                  <label htmlFor={key}>{name}</label>
                  <p>{description}</p>
                  <div className="numeric"><input type="number" id={key} value={Number.isNaN(settings[key]) ? "" : settings[key]} min={LIMITS[key].min} max={LIMITS[key].max} step={1} required disabled={busy}
                    onChange={e => setSettings(prev => ({ ...prev, [key]: e.target.valueAsNumber }))} /><span>{unit}</span></div>
                  <input type="range" aria-label={name} min={LIMITS[key].min} max={LIMITS[key].max} step={1}
                    value={Number.isNaN(settings[key]) ? LIMITS[key].min : settings[key]}
                    disabled={busy} onChange={e => setSettings(prev => ({ ...prev, [key]: e.target.valueAsNumber }))} />
                  <div className="range-labels"><span>{LIMITS[key].min}</span><span>{LIMITS[key].max.toLocaleString("en-US")}</span></div>
                </div>
              ))}
            </div>
            <p className="budget-note">Word counts are approximately max token length of summaries.</p>
          </section>
          <div className="bottom-actions">
            <p>{busy ? "Searching and summarizing web sources…" : "Results will include a summarizing research essay and sources."}</p>
            {busy ? <button type="button" className="secondary-button" onClick={() => pending.current?.abort()}>Cancel</button> :
              <button type="submit" className="primary-button">Start research <span aria-hidden="true">→</span></button>}
          </div>
        </form>
        <div ref={output} className="output" aria-busy={busy}>
          {busy && <div className="loading" role="status"><span className="spinner" aria-hidden="true"/><div><strong>Research in progress</strong><p>Gathering, summarizing, and synthesizing sources. This may take a few minutes.</p></div></div>}
          {error && <div className="error" role="alert">{error}</div>}
          {result && <section className="essay" aria-label="Research essay">
            <div className="essay-top"><span className="eyebrow">Research essay</span>{result.summary && <button type="button" className="text-button" onClick={copyEssay}>{copied ? "Copied!" : "Copy essay"}</button>}</div>
            <h2>{result.search_term}</h2>
            <div className="essay-meta">{result.summarized_count} of {result.result_count} sources summarized{result.summary && ` · ${result.summary.trim().split(/\s+/).filter(Boolean).length.toLocaleString("en-US")} words`}</div>
            {result.summary ? <Markdown>{result.summary}</Markdown> : <p>No synthesized essay was returned. Review the source results below or try another query.</p>}
          </section>}
          <Sources sources={result?.results || partial} />
        </div>
        <footer>pool <span>·</span> Review source material before relying on generated conclusions.</footer>
      </div>
    </main>
  );
}
