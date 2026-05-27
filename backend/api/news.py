"""
News Analysis API — Fixed NEPSE Sites Scraper.

Workflow:
  1. Concurrently scrape sharesansar.com, merolagani.com, nepsealpha.com
  2. Clean HTML noise with BeautifulSoup
  3. Feed combined content to Groq (llama-3.3-70b) for comprehensive analysis
  4. Return structured JSON to the frontend
"""

import os
import logging
from typing import List

import aiohttp
from bs4 import BeautifulSoup
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from langchain_groq import ChatGroq
from langchain_core.prompts import ChatPromptTemplate
from langchain_core.output_parsers import JsonOutputParser

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/news", tags=["News Analysis"])

if not os.environ.get("USER_AGENT"):
    os.environ["USER_AGENT"] = "TradeSight-NEPSE-Bot/1.0"

# ---------------------------------------------------------------------------
# NEPSE Target Sites
# ---------------------------------------------------------------------------

NEPSE_SOURCES = [
    {
        "name": "Sharesansar",
        "url": "https://www.sharesansar.com/news-page",
        "tags": ["p", "h1", "h2", "h3", "article", "li"],
    },
    {
        "name": "Mero Lagani",
        "url": "https://merolagani.com/NewsList.aspx",
        "tags": ["p", "h1", "h2", "h3", "span"],
    },
    {
        "name": "Nepse Alpha",
        "url": "https://nepsealpha.com/all-news?cid=1",
        "tags": ["p", "h1", "h2", "h3", "article"],
    },
]

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/124.0.0.0 Safari/537.36"
    ),
    "Accept-Language": "en-US,en;q=0.9",
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
}

# ---------------------------------------------------------------------------
# Pydantic Schemas
# ---------------------------------------------------------------------------

class NewsAnalysisResponse(BaseModel):
    overall_sentiment: str           # "Bullish" | "Bearish" | "Neutral"
    confidence: str                  # "High" | "Medium" | "Low"
    market_summary: str              # 3-4 sentence overall market digest
    key_points: List[str]            # Top 5 bullet-point takeaways
    sector_outlook: List[dict]       # [{"sector": "Hydropower", "sentiment": "Bullish", "reason": "..."}]
    top_movers: List[str]            # Tickers mentioned prominently
    recommendation: str              # Actionable investor insight
    sources_scraped: List[str]       # Names of sites successfully scraped

# ---------------------------------------------------------------------------
# Groq LLM Setup
# ---------------------------------------------------------------------------

def get_llm():
    api_key = os.getenv("GROQ_API_KEY")
    if not api_key:
        raise ValueError("GROQ_API_KEY not found in environment variables.")
    return ChatGroq(
        model="llama-3.3-70b-versatile",
        groq_api_key=api_key,
        temperature=0.2,
        max_tokens=2048,
    )

# ---------------------------------------------------------------------------
# Prompt
# ---------------------------------------------------------------------------

ANALYSIS_PROMPT = ChatPromptTemplate.from_messages([
    (
        "system",
        """You are a senior financial analyst and expert on the Nepal Stock Exchange (NEPSE).

You will receive aggregated news content scraped from multiple Nepali financial websites.
Your task is to synthesize this into a comprehensive market intelligence report.

Return ONLY a valid JSON object with exactly these fields:
{{
    "overall_sentiment": "<one of: Bullish, Bearish, Neutral>",
    "confidence": "<one of: High, Medium, Low>",
    "market_summary": "<3-4 sentence comprehensive summary of the current NEPSE market situation>",
    "key_points": [
        "<key market insight 1>",
        "<key market insight 2>",
        "<key market insight 3>",
        "<key market insight 4>",
        "<key market insight 5>"
    ],
    "sector_outlook": [
        {{"sector": "<sector name>", "sentiment": "<Bullish|Bearish|Neutral>", "reason": "<one sentence>"}},
        {{"sector": "<sector name>", "sentiment": "<Bullish|Bearish|Neutral>", "reason": "<one sentence>"}}
    ],
    "top_movers": ["<NEPSE ticker or company name>", "<ticker>", "<ticker>"],
    "recommendation": "<concise actionable recommendation for a NEPSE investor today>"
}}

Focus on NEPSE-specific context: sector names (Hydropower, Banking, Microfinance, Insurance, Development Banks),
Nepal Rastra Bank (NRB) policies, remittance flows, GDP indicators, and any specific tickers.
Be data-driven and grounded only in the provided content."""
    ),
    (
        "human",
        """Here is aggregated NEPSE market news content from {n_sources} source(s) — {source_names}:

---
{combined_text}
---

Provide your comprehensive JSON market intelligence report."""
    ),
])

# ---------------------------------------------------------------------------
# Scraper Helper
# ---------------------------------------------------------------------------

async def scrape_site(session: aiohttp.ClientSession, source: dict) -> dict:
    """Fetch and clean text from a single NEPSE news source."""
    name = source["name"]
    url = source["url"]
    try:
        async with session.get(url, headers=HEADERS, timeout=aiohttp.ClientTimeout(total=15)) as resp:
            if resp.status != 200:
                logger.warning(f"{name} returned HTTP {resp.status}")
                return {"name": name, "text": "", "success": False}
            html = await resp.text(encoding="utf-8", errors="replace")
        soup = BeautifulSoup(html, "lxml")
        # Remove script/style noise
        for tag in soup(["script", "style", "nav", "footer", "header", "aside"]):
            tag.decompose()
        # Extract useful tags
        parts = []
        for tag in soup.find_all(source["tags"]):
            text = tag.get_text(separator=" ", strip=True)
            if len(text) > 30:  # Skip tiny fragments
                parts.append(text)
        clean_text = "\n".join(parts)[:3000]  # Cap per source
        logger.info(f"Scraped {name}: {len(clean_text)} chars")
        return {"name": name, "text": clean_text, "success": bool(clean_text.strip())}
    except Exception as e:
        logger.warning(f"Failed to scrape {name} ({url}): {e}")
        return {"name": name, "text": "", "success": False}

# ---------------------------------------------------------------------------
# Endpoint
# ---------------------------------------------------------------------------

@router.post("/analyze", response_model=NewsAnalysisResponse)
async def analyze_nepse_news():
    """
    Scrape sharesansar.com, merolagani.com, and nepsealpha.com concurrently,
    then use Groq (Llama 3.3 70B) to produce a comprehensive NEPSE market analysis.
    No query needed — this always gives a full market overview.
    """
    try:
        # ── Step 1: Concurrently scrape all three NEPSE sites ─────────────
        import asyncio
        connector = aiohttp.TCPConnector(ssl=False)
        async with aiohttp.ClientSession(connector=connector) as session:
            results = await asyncio.gather(
                *[scrape_site(session, source) for source in NEPSE_SOURCES]
            )

        # ── Step 2: Build combined text from successful scrapes ───────────
        successful = [r for r in results if r["success"] and r["text"].strip()]

        if not successful:
            raise HTTPException(
                status_code=503,
                detail=(
                    "Could not extract content from any NEPSE news source. "
                    "The sites may be temporarily blocking automated access. Please try again later."
                ),
            )

        combined_parts = [
            f"[{r['name']}]\n{r['text']}" for r in successful
        ]
        combined_text = "\n\n---\n\n".join(combined_parts)
        source_names = ", ".join(r["name"] for r in successful)
        logger.info(f"Combined {len(successful)} sources ({len(combined_text)} chars total)")

        # ── Step 3: Analyze with Groq ─────────────────────────────────────
        llm = get_llm()
        parser = JsonOutputParser()
        chain = ANALYSIS_PROMPT | llm | parser

        result = await chain.ainvoke({
            "n_sources": len(successful),
            "source_names": source_names,
            "combined_text": combined_text,
        })

        # ── Step 4: Build and return response ─────────────────────────────
        return NewsAnalysisResponse(
            sources_scraped=[r["name"] for r in successful],
            **result,
        )

    except HTTPException:
        raise
    except ValueError as e:
        logger.error(f"Config error: {e}")
        raise HTTPException(status_code=500, detail=str(e))
    except Exception as e:
        logger.error(f"News analysis failed: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Analysis failed: {str(e)}")
