class SearchFailure(Exception):
    """
    Raised when the web search operation fails.

    Possible causes:
        - Search provider unavailable.
        - Network connection failure.
        - Search request timeout.
        - Search provider rate limiting.
    """

    def __init__(
        self,
        message: str = "Web search failed."
    ):
        self.message = message
        super().__init__(self.message)


class SynthesisFailure(Exception):
    """
    Raised when the final synthesis of individual
    webpage summaries fails.

    Preserves the individual source results so that
    successfully collected information is not lost.
    """

    def __init__(
        self,
        sources: list[dict],
        message: str = "Final synthesis failed."
    ):
        self.message = message
        self.sources = sources
        super().__init__(self.message)