import json
from datetime import datetime, timezone

from sqlalchemy import select, desc
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.user import User, UserProfile
from app.models.conversation import Conversation, Message
from app.services.llm_service import llm_service
from app.utils.prompt_templates import PROFILE_UPDATE_PROMPT


class MemoryService:
    """用户长期记忆管理"""

    async def get_profile(self, db: AsyncSession, user_id: int) -> dict:
        result = await db.execute(select(UserProfile).where(UserProfile.user_id == user_id))
        profile = result.scalar_one_or_none()
        if not profile:
            return {}
        return {
            "personality": profile.personality or {},
            "relationships": profile.relationships or {},
            "common_scenarios": profile.common_scenarios or [],
            "conversation_count": profile.conversation_count or 0,
        }

    async def get_similar_history(self, db: AsyncSession, user_id: int, limit: int = 3) -> list[dict]:
        """获取用户最近的相似问题历史"""
        result = await db.execute(
            select(Message)
            .join(Conversation)
            .where(Conversation.user_id == user_id, Message.role == "user")
            .order_by(desc(Message.created_at))
            .limit(20)
        )
        messages = result.scalars().all()

        history = []
        for msg in messages:
            history.append({
                "question": msg.content[:500],
                "time": msg.created_at.isoformat() if msg.created_at else "",
            })
        return history[:limit]

    async def update_profile_after_conversation(
        self,
        db: AsyncSession,
        user_id: int,
        latest_question: str,
        advisor_response: str,
        user_feedback: str = "",
    ) -> dict:
        """对话后自动更新用户画像"""
        current_profile = await self.get_profile(db, user_id)

        # Check if we should run a full LLM update (every 5 conversations)
        result = await db.execute(select(UserProfile).where(UserProfile.user_id == user_id))
        profile = result.scalar_one_or_none()

        if not profile:
            return current_profile

        profile.conversation_count += 1
        should_summarize = (
            profile.conversation_count % 5 == 0
            or (profile.last_summary_at is None)
        )

        if should_summarize and current_profile.get("personality"):
            # Use LLM to update the full profile
            prompt = PROFILE_UPDATE_PROMPT.format(
                current_profile=json.dumps(current_profile, ensure_ascii=False, indent=2),
                latest_question=latest_question[:1000],
                advisor_response=advisor_response[:1000],
                user_feedback=user_feedback or "用户未提供反馈",
            )
            try:
                response = await llm_service.chat(
                    [{"role": "user", "content": prompt}], temperature=0.3
                )
                # Extract JSON from response
                json_start = response.find("{")
                json_end = response.rfind("}") + 1
                if json_start >= 0 and json_end > json_start:
                    updated = json.loads(response[json_start:json_end])
                    profile.personality = updated.get("personality", profile.personality)
                    profile.relationships = updated.get("relationships", profile.relationships)
                    profile.common_scenarios = updated.get("common_scenarios", profile.common_scenarios)
            except Exception:
                pass

        profile.last_summary_at = datetime.now(timezone.utc)
        await db.flush()

        return await self.get_profile(db, user_id)


memory_service = MemoryService()
