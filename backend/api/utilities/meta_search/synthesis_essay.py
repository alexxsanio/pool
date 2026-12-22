import ollama

from api.utilities.meta_search.prompts import build_prompt_meta, SYSTEM_PROMPT


class SynthesisAgent:

    def __init__(
        self,
        model: str = "qwen2.5:14b",
        temperature: float = 0.3,
        context_window: int = 16384
    ):
        self.model = model
        self.temperature = temperature
        self.context_window = context_window

    def summarize(
        self,
        search_term: str,
        sub_summaries: list[str],
        sub_summary_tokens: int,
        max_summary_tokens: int
    ) -> str:

        prompt = build_prompt_meta(
            search_term=search_term,
            sub_summaries=sub_summaries,
            sub_summary_tokens=sub_summary_tokens,
            max_summary_tokens=max_summary_tokens
        )

        response = ollama.chat(
            model=self.model,
            messages=[
                {
                    "role": "system",
                    "content": SYSTEM_PROMPT
                },
                {
                    "role": "user",
                    "content": prompt
                }
            ],
            options={
                "temperature": self.temperature,
                "num_ctx": self.context_window,
                "num_predict": max_summary_tokens
            }
        )

        summary = response.message.content.strip()

        if not summary:
            raise RuntimeError(
                "The model returned an empty summary."
            )

        if response.done_reason == "length":
            raise RuntimeError(
                "The summary reached the generation limit "
                "and may be incomplete."
            )

        return summary