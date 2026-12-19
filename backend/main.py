from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from api import router


app = FastAPI(
    title="Meta Search API",
    description=(
        "An AI-powered research API that searches the web using ddgs, a terminal-based search tool, "
        "extracts webpage content, generates individual summaries, "
        "and synthesizes them into a coherent research essay."
    ),
    version="1.0.0"
)


# CORS configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"]
)


# Register API routes
app.include_router(router)


@app.get("/")
def root():
    return {
        "message": "Meta Search API is running."
    }


@app.get("/health")
def health_check():
    return {
        "status": "ok"
    }


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(
        "main:app",
        host="127.0.0.1",
        port=8000,
        reload=True
    )