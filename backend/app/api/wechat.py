import hashlib
import json
import time
from xml.etree import ElementTree as ET

from fastapi import APIRouter, Depends, HTTPException, Request, status, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.database import get_db
from app.config import get_settings
from app.models.user import User
from app.models.conversation import Conversation, Message
from app.services.advisor_service import advisor_service

router = APIRouter(prefix="/api/wechat", tags=["wechat"])

# In-memory session: wechat_user_id -> conversation_id
_wx_sessions: dict[str, int] = {}


@router.get("/callback")
async def wechat_verify(
    msg_signature: str = Query(...),
    timestamp: str = Query(...),
    nonce: str = Query(...),
    echostr: str = Query(...),
):
    """企业微信 URL 验证"""
    settings = get_settings()
    token = getattr(settings, 'wechat_token', '')
    if not token:
        return echostr

    tmp_list = sorted([token, timestamp, nonce])
    tmp_str = "".join(tmp_list)
    tmp_str = hashlib.sha1(tmp_str.encode()).hexdigest()

    if tmp_str == msg_signature:
        return echostr
    raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="签名验证失败")


@router.post("/callback")
async def wechat_callback(request: Request, db: AsyncSession = Depends(get_db)):
    """接收企业微信消息并回复"""
    body = await request.body()
    body_str = body.decode("utf-8")

    try:
        root = ET.fromstring(body_str)
    except ET.ParseError:
        return {"error": "invalid xml"}

    msg_type = root.findtext("MsgType", "")
    from_user = root.findtext("FromUserName", "")
    to_user = root.findtext("ToUserName", "")
    content = root.findtext("Content", "")

    if msg_type != "text" or not content:
        return _build_text_reply(from_user, to_user, "请发送文字消息描述你的问题。")

    # Find or create user by wechat mapping (using a system user for now)
    result = await db.execute(
        select(User).where(User.username == f"wx_{from_user}")
    )
    user = result.scalar_one_or_none()

    if not user:
        user = User(
            username=f"wx_{from_user}",
            email=f"wx_{from_user}@wechat.local",
            hashed_password="",
            display_name=from_user,
        )
        db.add(user)
        await db.flush()

    # Get or create conversation for this WeChat user
    conv_id = _wx_sessions.get(from_user)
    conversation = None
    if conv_id:
        result = await db.execute(
            select(Conversation).where(Conversation.id == conv_id, Conversation.user_id == user.id)
        )
        conversation = result.scalar_one_or_none()

    # Parse command
    if content.strip() == "/new":
        _wx_sessions.pop(from_user, None)
        return _build_text_reply(from_user, to_user, "已开始新对话，请发送你的问题。")

    if content.strip() == "/profile":
        from app.services.memory_service import memory_service
        profile = await memory_service.get_profile(db, user.id)
        profile_text = json.dumps(profile, ensure_ascii=False, indent=2)
        return _build_text_reply(from_user, to_user, f"你的画像：\n{profile_text}")

    # Generate advice
    conversation = None
    response, references = await advisor_service.get_advice_sync(db, user.id, content)

    # Save messages
    if not conversation:
        conversation = Conversation(user_id=user.id, title=content[:30])
        db.add(conversation)
        await db.flush()

    db.add(Message(conversation_id=conversation.id, role="user", content=content))
    db.add(Message(conversation_id=conversation.id, role="assistant", content=response))
    await db.flush()

    _wx_sessions[from_user] = conversation.id

    # WeChat message length limit: split if too long
    return _build_text_reply(from_user, to_user, response)


def _build_text_reply(to_user: str, from_user: str, content: str):
    """构建企业微信文本回复的 XML"""
    # Split long messages
    chunks = _split_message(content, max_len=1800)

    if len(chunks) == 1:
        reply_xml = f"""<xml>
<ToUserName><![CDATA[{to_user}]]></ToUserName>
<FromUserName><![CDATA[{from_user}]]></FromUserName>
<CreateTime>{int(time.time())}</CreateTime>
<MsgType><![CDATA[text]]></MsgType>
<Content><![CDATA[{chunks[0]}]]></Content>
</xml>"""

        from fastapi.responses import Response
        return Response(content=reply_xml, media_type="application/xml")

    # Multiple parts
    from fastapi.responses import Response
    return Response(content=chunks[0], media_type="application/xml")


def _split_message(content: str, max_len: int = 1800) -> list[str]:
    if len(content) <= max_len:
        return [content]

    chunks = []
    while content:
        if len(content) <= max_len:
            chunks.append(content)
            break
        split_at = content.rfind("\n", 0, max_len)
        if split_at == -1 or split_at < max_len // 2:
            split_at = max_len
        chunks.append(content[:split_at])
        content = content[split_at:].lstrip()
    return chunks
