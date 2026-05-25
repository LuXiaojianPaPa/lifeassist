from typing import AsyncIterator
from openai import AsyncOpenAI

from app.config import get_settings


class LLMService:
    def __init__(self):
        settings = get_settings()
        self.client = AsyncOpenAI(
            api_key=settings.deepseek_api_key,
            base_url=settings.deepseek_base_url,
        )
        self.model = settings.deepseek_model

    async def chat(self, messages: list[dict], temperature: float = 0.7) -> str:
        response = await self.client.chat.completions.create(
            model=self.model,
            messages=messages,
            temperature=temperature,
            max_tokens=4096,
        )
        return response.choices[0].message.content or ""

    async def chat_stream(self, messages: list[dict], temperature: float = 0.7) -> AsyncIterator[str]:
        stream = await self.client.chat.completions.create(
            model=self.model,
            messages=messages,
            temperature=temperature,
            max_tokens=4096,
            stream=True,
        )
        async for chunk in stream:
            if chunk.choices[0].delta.content:
                yield chunk.choices[0].delta.content

    async def generate_title(self, first_message: str) -> str:
        from app.utils.prompt_templates import TITLE_GENERATION_PROMPT

        messages = [
            {"role": "system", "content": "你是一个简洁的标题生成器。"},
            {"role": "user", "content": TITLE_GENERATION_PROMPT.format(first_message=first_message)},
        ]
        title = await self.chat(messages, temperature=0.3)
        return title.strip()[:20]

    async def generate_search_queries(self, question: str) -> list[str]:
        from app.utils.prompt_templates import SEARCH_QUERY_PROMPT

        messages = [
            {"role": "system", "content": "你是一个古典文献检索专家。"},
            {"role": "user", "content": SEARCH_QUERY_PROMPT.format(question=question)},
        ]
        result = await self.chat(messages, temperature=0.5)
        queries = [q.strip() for q in result.strip().split("\n") if q.strip()]
        return queries[:5]


llm_service = LLMService()
