import hashlib
import re

import httpx
from sqlalchemy import select, text
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.models.cached_text import CachedText
from app.services.llm_service import llm_service


class SearchService:
    """典籍检索服务：Web Search + 本地向量缓存"""

    def __init__(self):
        self.settings = get_settings()
        self._embedding_model = None

    async def search_references(
        self, db: AsyncSession, question: str, top_k: int = 5
    ) -> list[dict]:
        """综合检索: 先查本地缓存，不足则联网搜索"""
        queries = await llm_service.generate_search_queries(question)
        results = []

        for query in queries:
            local = await self._search_local(db, query, top_k=2)
            results.extend(local)

        if len(results) < 3:
            web_results = await self._search_web(queries[0])
            for wr in web_results:
                cached = await self._cache_text(db, wr)
                results.append(cached)

        return self._deduplicate(results)[:top_k]

    async def _search_local(self, db: AsyncSession, query: str, top_k: int) -> list[dict]:
        """全文搜索本地缓存的典籍内容"""
        result = await db.execute(
            text(
                """SELECT id, title, author, dynasty, content, source_url
                   FROM cached_texts
                   WHERE to_tsvector('simple', content) @@ plainto_tsquery('simple', :query)
                   ORDER BY access_count DESC
                   LIMIT :limit"""
            ),
            {"query": query, "limit": top_k},
        )
        rows = result.fetchall()
        return [
            {
                "id": r[0],
                "title": r[1],
                "author": r[2],
                "dynasty": r[3],
                "content": r[4][:2000],
                "source_url": r[5],
            }
            for r in rows
        ]

    async def _search_web(self, query: str) -> list[dict]:
        """通过联网搜索检索典籍相关内容"""
        urls_to_try = [
            f"https://www.gushiwen.cn/search?kw={query}",
            f"https://so.gushiwen.cn/search?value={query}",
        ]

        results = []
        async with httpx.AsyncClient(timeout=15) as client:
            for url in urls_to_try:
                try:
                    resp = await client.get(url, headers={
                        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"
                    })
                    if resp.status_code == 200:
                        extracted = self._extract_text_from_html(resp.text, query)
                        if extracted:
                            results.extend(extracted)
                except Exception:
                    continue

        # Also use LLM to suggest classical references if web search fails
        if not results:
            results = await llm_service.chat(
                [
                    {
                        "role": "system",
                        "content": (
                            "你是中国古典文献专家。请根据用户的问题，从《资治通鉴》《二十四史》《史记》"
                            "《论语》《道德经》《韩非子》等经典中，找出 2 个最相关的历史典故。"
                            "每个典故写出：1) 来源于哪本书 2) 涉及的朝代 3) 涉及的著名人物 "
                            "4) 典故原文（文言文）5) 简明背景故事（白话）。用中文回答。"
                        ),
                    },
                    {"role": "user", "content": f"请为以下问题找到最相关的历史典故：{query}"},
                ],
                temperature=0.5,
            )
            return [{"title": "LLM 关联典故", "content": results, "source_url": "", "author": "", "dynasty": ""}]

        return results

    def _extract_text_from_html(self, html: str, query: str) -> list[dict]:
        """从 HTML 中提取相关的文本块"""
        text = re.sub(r"<[^>]+>", " ", html)
        text = re.sub(r"\s+", " ", text)
        results = []

        # Split into chunks around keywords
        keywords = [c for c in query if ord(c) > 127]
        for kw in keywords:
            idx = text.find(kw)
            if idx >= 0:
                start = max(0, idx - 200)
                end = min(len(text), idx + 800)
                chunk = text[start:end].strip()
                if len(chunk) > 100:
                    results.append({
                        "title": f"检索结果: {kw}",
                        "content": chunk,
                        "source_url": "",
                        "author": "",
                        "dynasty": "",
                    })

        return results[:3]

    async def _cache_text(self, db: AsyncSession, item: dict) -> dict:
        """缓存检索到的文本"""
        content_hash = hashlib.sha256(item["content"].encode()).hexdigest()

        existing = await db.execute(
            select(CachedText).where(CachedText.content_hash == content_hash)
        )
        cached = existing.scalar_one_or_none()
        if cached:
            cached.access_count += 1
            return {
                "id": cached.id,
                "title": cached.title,
                "author": cached.author,
                "dynasty": cached.dynasty,
                "content": cached.content[:2000],
                "source_url": cached.source_url,
            }

        cached = CachedText(
            source_url=item.get("source_url", ""),
            title=item.get("title", ""),
            author=item.get("author", ""),
            dynasty=item.get("dynasty", ""),
            content=item["content"],
            content_hash=content_hash,
        )
        db.add(cached)
        await db.flush()
        return {
            "id": cached.id,
            "title": cached.title,
            "author": cached.author,
            "dynasty": cached.dynasty,
            "content": cached.content[:2000],
            "source_url": cached.source_url,
        }

    def _deduplicate(self, results: list[dict]) -> list[dict]:
        seen = set()
        unique = []
        for r in results:
            key = r.get("content", "")[:100]
            if key not in seen:
                seen.add(key)
                unique.append(r)
        return unique


search_service = SearchService()
