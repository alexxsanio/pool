from api.utilities.utilities import summarize_result, summarize_results, web_search


def search_and_summarize(
    search_term: str,
    k: int = 5,
    sub_summary_tokens: int = 150,
    max_summary_tokens: int = 1000
) -> dict:

    results = web_search(search_term, k)

    sub_summaries = []
    summarized_results = []

    for result in results:
        summary = summarize_result(
            result,
            token_length=sub_summary_tokens,
        )

        sub_summaries.append(summary)

        if summary: 
            summarized_results.append({
                **result,
                "summary": summary,
            })

    final_summary = summarize_results(
        search_term=search_term,
        sub_summaries=sub_summaries,
        sub_summary_tokens=sub_summary_tokens,
        max_summary_tokens=max_summary_tokens
    ) if sub_summaries else None

    return {
        "search_term": search_term,
        "result_count": len(results),
        "summarized_results": summarized_results,
        "summary": final_summary
    }