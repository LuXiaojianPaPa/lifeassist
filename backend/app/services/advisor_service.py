import json
from typing import AsyncIterator

from sqlalchemy.ext.asyncio import AsyncSession

from app.services.llm_service import llm_service
from app.services.search_service import search_service
from app.services.memory_service import memory_service
from app.utils.prompt_templates import SYSTEM_PROMPT


class AdvisorService:
    """核心建议生成流程"""

    async def get_advice(
        self,
        db: AsyncSession,
        user_id: int,
        question: str,
    ) -> AsyncIterator[str]:
        """生成建议的主流程，流式返回结果"""

        # Step 1: Load user profile
        user_profile = await memory_service.get_profile(db, user_id)

        # Step 2: Load similar history
        similar_history = await memory_service.get_similar_history(db, user_id)

        # Step 3: Search classical references
        references = await search_service.search_references(db, question)
        references_text = self._format_references(references)

        # Step 4: Build prompt and stream response
        user_prompt = self._build_user_prompt(
            user_profile=json.dumps(user_profile, ensure_ascii=False, indent=2),
            similar_history=json.dumps(similar_history, ensure_ascii=False, indent=2),
            user_question=question,
            reference_texts=references_text,
        )

        messages = [
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": user_prompt},
        ]

        full_response = ""
        async for chunk in llm_service.chat_stream(messages):
            full_response += chunk
            yield chunk

        # Step 5: Update user memory (after streaming)
        await memory_service.update_profile_after_conversation(
            db=db,
            user_id=user_id,
            latest_question=question,
            advisor_response=full_response,
        )
        await db.flush()

    async def get_advice_sync(
        self, db: AsyncSession, user_id: int, question: str
    ) -> tuple[str, list[dict]]:
        """非流式版本，用于微信等需要完整响应的场景"""
        user_profile = await memory_service.get_profile(db, user_id)
        similar_history = await memory_service.get_similar_history(db, user_id)
        references = await search_service.search_references(db, question)
        references_text = self._format_references(references)

        user_prompt = self._build_user_prompt(
            user_profile=json.dumps(user_profile, ensure_ascii=False, indent=2),
            similar_history=json.dumps(similar_history, ensure_ascii=False, indent=2),
            user_question=question,
            reference_texts=references_text,
        )

        messages = [
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": user_prompt},
        ]

        response = await llm_service.chat(messages)

        await memory_service.update_profile_after_conversation(
            db=db,
            user_id=user_id,
            latest_question=question,
            advisor_response=response,
        )
        await db.flush()

        return response, references

    def _format_references(self, references: list[dict]) -> str:
        if not references:
            return "（未找到相关典籍内容，请根据你的知识储备推荐相关典故）"

        parts = []
        for i, ref in enumerate(references, 1):
            parts.append(f"[参考{i}] {ref.get('title', '佚名')}")
            if ref.get("author"):
                parts.append(f"  作者/出处: {ref['author']}")
            if ref.get("dynasty"):
                parts.append(f"  朝代: {ref['dynasty']}")
            parts.append(f"  内容: {ref.get('content', '')[:1500]}")
            parts.append("")
        return "\n".join(parts)

    def _build_user_prompt(self, **kwargs) -> str:
        return f"""## 用户画像
{kwargs['user_profile']}

## 相似历史问题
{kwargs['similar_history']}

## 当前问题
{kwargs['user_question']}

## 相关典籍参考
{kwargs['reference_texts']}

请按照你的五段式回答风格，分析并给出建议。"""


advisor_service = AdvisorService()
