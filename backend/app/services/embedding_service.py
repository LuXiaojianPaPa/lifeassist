import hashlib
from typing import Sequence

from sqlalchemy import select, text
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.models.cached_text import CachedText


class EmbeddingService:
    """向量嵌入服务 — 使用 sentence-transformers 生成中文文本嵌入"""

    def __init__(self):
        self._model = None
        self.settings = get_settings()

    @property
    def model(self):
        if self._model is None:
            from sentence_transformers import SentenceTransformer
            self._model = SentenceTransformer(self.settings.embedding_model)
        return self._model

    def embed(self, texts: list[str]) -> list[list[float]]:
        embeddings = self.model.encode(texts, normalize_embeddings=True)
        return embeddings.tolist()

    async def index_cached_texts(self, db: AsyncSession, batch_size: int = 50):
        """为缓存的文本批量生成嵌入向量"""
        result = await db.execute(
            select(CachedText).where(CachedText.embedding.is_(None)).limit(batch_size)
        )
        texts = result.scalars().all()

        if not texts:
            return 0

        contents = [t.content[:2000] for t in texts]
        embeddings = self.embed(contents)

        for t, emb in zip(texts, embeddings):
            t.embedding = emb

        await db.flush()
        return len(texts)

    async def search_similar(
        self, db: AsyncSession, query: str, top_k: int = 5
    ) -> list[dict]:
        """向量相似度搜索"""
        query_embedding = self.embed([query])[0]

        result = await db.execute(
            text(
                """SELECT id, title, author, dynasty, content, source_url,
                          1 - (embedding <=> :embedding) AS similarity
                   FROM cached_texts
                   WHERE embedding IS NOT NULL
                   ORDER BY embedding <=> :embedding
                   LIMIT :limit"""
            ),
            {"embedding": str(query_embedding), "limit": top_k},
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
                "similarity": round(float(r[6]), 3),
            }
            for r in rows
        ]


embedding_service = EmbeddingService()
