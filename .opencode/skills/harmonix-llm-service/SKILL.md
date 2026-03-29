---
name: harmonix-llm-service
description: Azure OpenAI integration patterns for Harmonix — structured output, streaming, token budgets, fallback, and the strict LLM usage boundary (extraction/explanation/suggestion only)
license: MIT
compatibility: opencode
metadata:
  project: harmonix
  layer: services
---

## LLM Usage Boundary — Critical Rule

LLM is used **only** for:
1. **Trait extraction** — parsing onboarding chat into structured personality traits
2. **Match explanation** — generating human-readable "why compatible" reasons
3. **Chat suggestions** — proposing reply text (user decides whether to send)

LLM is **never** used for:
- Match scoring or ranking (deterministic algorithm only)
- Stage transition decisions (rule-based only)
- Any real-time user-facing hot path where latency > 2s is unacceptable

## Azure OpenAI Configuration

```python
# app/config.py
class Settings(BaseSettings):
    azure_openai_endpoint: str
    azure_openai_api_key: str
    azure_openai_deployment: str = "gpt-4o"
    azure_openai_embedding_deployment: str = "text-embedding-3-small"
    azure_openai_api_version: str = "2024-02-01"
```

```python
# app/services/llm_service.py
from openai import AsyncAzureOpenAI

client = AsyncAzureOpenAI(
    azure_endpoint=settings.azure_openai_endpoint,
    api_key=settings.azure_openai_api_key,
    api_version=settings.azure_openai_api_version,
)
```

## Token Budgets (enforce per call type)

| Use case | max_tokens | Model |
|---|---|---|
| Trait extraction | 1000 | gpt-4o |
| Match explanation | 500 | gpt-4o |
| Chat suggestion | 300 | gpt-4o |
| Relationship analysis | 600 | gpt-4o |
| Embedding | n/a | text-embedding-3-small |

Always pass `max_tokens` explicitly. Never rely on model defaults.

## Core Methods

### `generate(prompt, max_tokens)` → `(str, usage)`

```python
async def generate(self, prompt: str, max_tokens: int = 500) -> tuple[str, dict]:
    response = await client.chat.completions.create(
        model=settings.azure_openai_deployment,
        messages=[{"role": "user", "content": prompt}],
        max_tokens=max_tokens,
        temperature=0.7,
    )
    usage = {
        "prompt_tokens": response.usage.prompt_tokens,
        "completion_tokens": response.usage.completion_tokens,
        "total_tokens": response.usage.total_tokens,
    }
    return response.choices[0].message.content, usage
```

### `structured_output(prompt, schema)` → `dict`

Always request JSON. Validate against the provided schema. Use retry fallback on parse/validation failure:

```python
from jsonschema import validate, ValidationError

async def structured_output(self, prompt: str, schema: dict, max_tokens: int = 1000) -> tuple[dict, dict]:
    full_prompt = prompt + "\n\nRespond ONLY with valid JSON. No explanation, no markdown."
    
    for attempt in range(2):
        raw, usage = await self.generate(full_prompt, max_tokens)
        try:
            # Strip markdown code fences if present
            clean = re.sub(r"```json|```", "", raw).strip()
            parsed = json.loads(clean)
            validate(instance=parsed, schema=schema)
            return parsed, usage
        except (json.JSONDecodeError, ValidationError):
            if attempt == 0:
                # Retry with corrective prompt
                full_prompt = f"Fix this invalid JSON and return only valid JSON:\n{raw}"
            else:
                logger.error("llm_json_parse_failed", raw=raw[:200])
                raise ValueError("LLM returned invalid JSON (parse/schema) after retry")
```

### `stream(prompt)` → `AsyncGenerator[str]`

For SSE endpoints only:

```python
async def stream(self, prompt: str, max_tokens: int = 300) -> AsyncGenerator[str, None]:
    response = await client.chat.completions.create(
        model=settings.azure_openai_deployment,
        messages=[{"role": "user", "content": prompt}],
        max_tokens=max_tokens,
        temperature=0.7,
        stream=True,
    )
    async for chunk in response:
        delta = chunk.choices[0].delta.content
        if delta:
            yield delta
```

## Trait Extraction Prompt

```python
TRAIT_EXTRACTION_PROMPT = """
You are an expert psychologist. Based on the onboarding conversation below, extract the user's personality profile.

Return a JSON object with exactly these keys:
- extroversion: float 0.0-1.0 (0=highly introverted, 1=highly extroverted)
- attachment_style: one of "secure", "anxious", "avoidant", "disorganized"
- communication_style: one of "direct", "indirect", "expressive", "reserved"
- love_language: one of "words", "acts", "gifts", "time", "touch"
- conflict_style: one of "collaborative", "avoidant", "competitive", "accommodating"
- financial_attitude: one of "saver", "spender", "balanced", "risk_taker"
- family_vision: string, 1-2 sentence summary of desired family structure
- lifestyle: one of "adventurous", "homebody", "balanced", "social"
- marriage_priority: float 0.0-1.0 (0=not urgent, 1=very urgent)
- values: string, top 3 life values comma-separated
- confidence: float 0.0-1.0, your overall confidence in this extraction

Conversation:
{chat_history}
"""
```

## Embedding

```python
async def embed(self, text: str) -> list[float]:
    response = await client.embeddings.create(
        model=settings.azure_openai_embedding_deployment,
        input=text,
    )
    return response.data[0].embedding
```

- Always cache embeddings in Redis (`embedding:{user_id}`, TTL 86400s)
- Generate embedding from a normalized trait summary string, not raw chat
- Embedding dimension: 1536 (text-embedding-3-small)

## Error Handling

```python
from openai import RateLimitError, APITimeoutError, APIConnectionError

try:
    result, usage = await llm.structured_output(prompt, schema)
except RateLimitError:
    logger.warning("llm_rate_limited", user_id=user_id)
    raise HTTPException(status_code=429, detail="AI service busy, please retry")
except (APITimeoutError, APIConnectionError) as e:
    logger.error("llm_connection_failed", error=str(e))
    raise HTTPException(status_code=503, detail="AI service unavailable")
```

## Logging Per LLM Call

Always log:
- Call type (trait_extraction / match_explanation / chat_suggestion)
- user_id
- token usage (from response)
- latency

```python
logger.info(
    "llm_call_complete",
    call_type="trait_extraction",
    user_id=user_id,
    prompt_tokens=usage["prompt_tokens"],
    completion_tokens=usage["completion_tokens"],
    total_tokens=usage["total_tokens"],
    latency_ms=elapsed,
)
```
