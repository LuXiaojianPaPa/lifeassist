from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.api.deps import get_current_user
from app.models.user import User
from app.services.memory_service import memory_service

router = APIRouter(prefix="/api/profile", tags=["profile"])


@router.get("")
async def get_profile(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """获取用户画像"""
    profile = await memory_service.get_profile(db, current_user.id)
    return {
        "user": {
            "id": current_user.id,
            "username": current_user.username,
            "display_name": current_user.display_name,
        },
        "profile": profile,
    }


@router.get("/history")
async def get_problem_history(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """获取用户的问题历史摘要"""
    similar = await memory_service.get_similar_history(db, current_user.id, limit=10)
    return {"history": similar}
