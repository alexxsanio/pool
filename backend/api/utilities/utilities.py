import requests
from bs4 import BeautifulSoup

from ddgs import DDGS

from .meta_search.prompts import summarize_text
from .meta_search.synthesis_essay import SynthesisAgent

def web_search(query: str, k: int = 10) -> list[dict]:
    return list(DDGS().text(
        query=query,
        max_results=k,
        backend="google,bing,brave,duckduckgo,yahoo"
    ))


def summarize_result(result: dict, token_length: int = 100) -> str:
    """AI summary of one webpage of google search result.
    Args:
        result (dict): A dictionary containing the URL, title, and description of a webpage.
        token_length (int): The maximum number of tokens in the summary.
    Returns:
        str: A text summary of the webpage."""
    text = extract_webpage_text(result["href"])

    if not text:
        return False

    return summarize_text(text, token_length)


def summarize_results(search_term: str, 
                      sub_summaries: list[str],
                      sub_summary_tokens: int = 150,
                      max_summary_tokens: int = 1000) -> str:
    """AI summary of one webpage.
    Args:
        search_term (str): The search term used to find the webpage.
        sub_summaries (list[str]): A list of summaries for each webpage.
        sub_summary_tokens (int): The maximum number of tokens in each sub-summary.
        max_summary_tokens (int): The maximum number of tokens in the final summary.
    Returns:
        str: A text summary of the webpage."""

    agent = SynthesisAgent()

    summary = agent.summarize(
        search_term=search_term,
        sub_summaries=sub_summaries,
        sub_summary_tokens=sub_summary_tokens,
        max_summary_tokens=max_summary_tokens
    )

    return summary


def extract_webpage_text(url: str) -> str:
    """Fetch a webpage and concatenate its HTML inner text."""

    try: 
        response = requests.get(
            url,
            headers={"User-Agent": "Mozilla/5.0"},
            timeout=30
        )

        if not response.ok:
                return False
        
        soup = BeautifulSoup(response.text, "html.parser")
    
        # Remove non-content elements
        for tag in soup(["script", "style", "noscript", "template"]):
            tag.decompose()
    
        # Concatenate all remaining inner text
        text = " ".join(soup.stripped_strings)
    
        return text
    except requests.RequestException:
        return False