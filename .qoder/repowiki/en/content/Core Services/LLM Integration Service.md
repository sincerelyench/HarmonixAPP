# LLM Integration Service

<cite>
**Referenced Files in This Document**
- [llm_service.py](file://backend/app/services/llm_service.py)
- [ai.py](file://backend/app/api/ai.py)
- [chat.py](file://backend/app/api/chat.py)
- [embedding.py](file://backend/app/utils/embedding.py)
- [conversation.py](file://backend/app/models/conversation.py)
- [chat.py](file://backend/app/models/chat.py)
- [conversation.py](file://backend/app/schemas/conversation.py)
- [chat.py](file://backend/app/schemas/chat.py)
- [config.py](file://backend/app/config.py)
- [main.py](file://backend/app/main.py)
- [verify_doubao_stack.py](file://backend/scripts/verify_doubao_stack.py)
- [test_embedding_service.py](file://backend/tests/test_embedding_service.py)
- [test_doubao_base_url.py](file://backend/tests/test_doubao_base_url.py)
- [test_verify_doubao_stack.py](file://backend/tests/test_verify_doubao_stack.py)
- [doubao-unification-spec.md](file://docs/doubao-unification-spec.md)
- [doubao-voice-auth-research.md](file://docs/doubao-voice-auth-research.md)
</cite>

## Table of Contents
1. [Introduction](#introduction)
2. [Project Structure](#project-structure)
3. [Core Components](#core-components)
4. [Architecture Overview](#architecture-overview)
5. [Detailed Component Analysis](#detailed-component-analysis)
6. [Dependency Analysis](#dependency-analysis)
7. [Performance Considerations](#performance-considerations)
8. [Troubleshooting Guide](#troubleshooting-guide)
9. [Conclusion](#conclusion)
10. [Appendices](#appendices)

## Introduction
This document describes the LLM integration service that powers conversational AI within the Harmonix backend. It covers the OpenAI-compatible interface, model selection, prompt engineering, response processing, integration with the Doubao AI platform, embedding generation, and vector similarity search. It also documents model configuration, rate limiting, fallback mechanisms, error handling, conversation context management, response streaming, and cost optimization strategies. Finally, it provides examples of API usage, model parameter tuning, and troubleshooting guidance.

## Project Structure
The LLM integration spans several backend modules:
- API layer: OpenAI-compatible endpoints for chat completions and embeddings
- Service layer: LLM orchestration, session management, and provider bridging
- Utilities: Embedding generation and similarity search helpers
- Models and Schemas: Conversation and chat data structures
- Tests and documentation: Doubao stack verification and integration specs

```mermaid
graph TB
subgraph "API Layer"
AIAPI["ai.py"]
ChatAPI["chat.py"]
end
subgraph "Service Layer"
LLMSvc["llm_service.py"]
end
subgraph "Utilities"
EmbedUtil["embedding.py"]
end
subgraph "Models & Schemas"
ConvModel["models/conversation.py"]
ChatModel["models/chat.py"]
ConvSchema["schemas/conversation.py"]
ChatSchema["schemas/chat.py"]
end
subgraph "Config & Entry"
Cfg["config.py"]
Main["main.py"]
end
subgraph "Verification & Docs"
Verify["scripts/verify_doubao_stack.py"]
Spec1["docs/doubao-unification-spec.md"]
Spec2["docs/doubao-voice-auth-research.md"]
end
AIAPI --> LLMSvc
ChatAPI --> LLMSvc
LLMSvc --> EmbedUtil
LLMSvc --> ConvModel
LLMSvc --> ChatModel
LLMSvc --> ConvSchema
LLMSvc --> ChatSchema
LLMSvc --> Cfg
Main --> AIAPI
Main --> ChatAPI
Verify --> LLMSvc
Spec1 --> LLMSvc
Spec2 --> LLMSvc
```

**Diagram sources**
- [ai.py](file://backend/app/api/ai.py)
- [chat.py](file://backend/app/api/chat.py)
- [llm_service.py](file://backend/app/services/llm_service.py)
- [embedding.py](file://backend/app/utils/embedding.py)
- [conversation.py](file://backend/app/models/conversation.py)
- [chat.py](file://backend/app/models/chat.py)
- [conversation.py](file://backend/app/schemas/conversation.py)
- [chat.py](file://backend/app/schemas/chat.py)
- [config.py](file://backend/app/config.py)
- [main.py](file://backend/app/main.py)
- [verify_doubao_stack.py](file://backend/scripts/verify_doubao_stack.py)
- [doubao-unification-spec.md](file://docs/doubao-unification-spec.md)
- [doubao-voice-auth-research.md](file://docs/doubao-voice-auth-research.md)

**Section sources**
- [main.py](file://backend/app/main.py)
- [config.py](file://backend/app/config.py)

## Core Components
- OpenAI-compatible API endpoints for chat and embeddings
- LLM orchestration service managing sessions, model selection, and provider bridging
- Embedding utilities for vector generation and similarity search
- Conversation and chat models/schemas for persistence and validation
- Configuration and runtime settings for providers, limits, and fallbacks
- Verification scripts and documentation for Doubao integration

**Section sources**
- [ai.py](file://backend/app/api/ai.py)
- [chat.py](file://backend/app/api/chat.py)
- [llm_service.py](file://backend/app/services/llm_service.py)
- [embedding.py](file://backend/app/utils/embedding.py)
- [conversation.py](file://backend/app/models/conversation.py)
- [chat.py](file://backend/app/models/chat.py)
- [conversation.py](file://backend/app/schemas/conversation.py)
- [chat.py](file://backend/app/schemas/chat.py)
- [config.py](file://backend/app/config.py)

## Architecture Overview
The LLM integration follows a layered architecture:
- API layer exposes OpenAI-compatible routes for chat completions and embeddings
- Service layer encapsulates LLM logic, including model selection, prompt construction, streaming, and fallbacks
- Utility layer handles embeddings and similarity search
- Persistence layer stores conversations and messages via models and schemas
- Configuration layer centralizes provider settings and limits
- Verification layer ensures Doubao stack health and base URL correctness

```mermaid
sequenceDiagram
participant Client as "Client"
participant API as "OpenAI-Compatible API"
participant SVC as "LLM Service"
participant Provider as "Doubao Provider"
participant Embed as "Embedding Utils"
Client->>API : "POST /chat/completions"
API->>SVC : "invoke_llm(prompt, stream, model)"
SVC->>Provider : "send completion request"
Provider-->>SVC : "streamed chunks or final response"
SVC-->>API : "stream or aggregated response"
API-->>Client : "response"
Client->>API : "POST /embeddings"
API->>SVC : "generate_embeddings(texts)"
SVC->>Embed : "create vectors"
Embed-->>SVC : "vectors"
SVC-->>API : "embeddings"
API-->>Client : "embeddings"
```

**Diagram sources**
- [ai.py](file://backend/app/api/ai.py)
- [llm_service.py](file://backend/app/services/llm_service.py)
- [embedding.py](file://backend/app/utils/embedding.py)

## Detailed Component Analysis

### OpenAI-Compatible API Layer
- Chat Completions Endpoint
  - Accepts messages, model, temperature, max tokens, and streaming flag
  - Delegates to LLM service for orchestration
  - Supports server-sent events for streaming responses
- Embeddings Endpoint
  - Accepts input texts and model identifier
  - Returns dense vectors suitable for similarity search

Implementation highlights:
- Streaming support via server-sent events
- Request validation and schema enforcement
- Forwarding of provider-specific parameters to underlying service

**Section sources**
- [ai.py](file://backend/app/api/ai.py)
- [chat.py](file://backend/app/api/chat.py)

### LLM Orchestration Service
Responsibilities:
- Session management: maintains conversation context across turns
- Model selection: chooses appropriate Doubao model based on configuration and request
- Prompt engineering: constructs system/user/assistant prompts and context windows
- Response processing: aggregates streamed chunks, applies post-processing, and handles errors
- Fallback mechanisms: retries and alternate providers when primary fails
- Rate limiting: enforces per-user/per-model limits using Redis or in-memory counters
- Cost optimization: minimizes tokens by pruning context and using efficient summarization

Key flows:
- Chat completion pipeline with streaming and fallback
- Embedding generation pipeline with batching and caching
- Conversation context management with truncation and summarization

```mermaid
flowchart TD
Start(["Receive Request"]) --> Validate["Validate Inputs<br/>and Schema"]
Validate --> BuildPrompt["Build Prompt<br/>and Context Window"]
BuildPrompt --> SelectModel["Select Model<br/>and Provider"]
SelectModel --> StreamCheck{"Streaming?"}
StreamCheck --> |Yes| Stream["Stream Chunks"]
StreamCheck --> |No| Aggregate["Aggregate Response"]
Stream --> PostProcess["Post-process<br/>and Error Handling"]
Aggregate --> PostProcess
PostProcess --> SaveConv["Persist Conversation<br/>and Messages"]
SaveConv --> End(["Return Response"])
```

**Diagram sources**
- [llm_service.py](file://backend/app/services/llm_service.py)

**Section sources**
- [llm_service.py](file://backend/app/services/llm_service.py)

### Embedding Generation and Vector Similarity Search
- Embedding Generation
  - Converts input texts into dense vectors
  - Supports batching to reduce overhead
  - Applies normalization and optional caching
- Vector Similarity Search
  - Computes cosine similarity against stored vectors
  - Returns top-k matches with confidence scores
  - Used for retrieval-augmented generation (RAG) and context retrieval

```mermaid
flowchart TD
EStart(["Generate Embeddings"]) --> Batch["Batch Texts"]
Batch --> Encode["Encode via Provider"]
Encode --> Normalize["Normalize Vectors"]
Normalize --> Store["Store in Vector Store"]
Store --> Query["Similarity Query"]
Query --> Score["Compute Cosine Scores"]
Score --> TopK["Top-K Selection"]
TopK --> EEnd(["Return Results"])
```

**Diagram sources**
- [embedding.py](file://backend/app/utils/embedding.py)

**Section sources**
- [embedding.py](file://backend/app/utils/embedding.py)

### Conversation Context Management
- Message persistence: stores user and assistant messages with metadata
- Context window: dynamically prunes older messages to fit model limits
- Summarization: periodically summarizes long conversations to reduce token usage
- Retrieval: fetches recent context for prompt construction

```mermaid
classDiagram
class Conversation {
+uuid id
+uuid user_id
+datetime created_at
+datetime updated_at
}
class Message {
+uuid id
+uuid conversation_id
+string role
+text content
+datetime created_at
}
Conversation "1" --> "many" Message : "has"
```

**Diagram sources**
- [conversation.py](file://backend/app/models/conversation.py)
- [chat.py](file://backend/app/models/chat.py)
- [conversation.py](file://backend/app/schemas/conversation.py)
- [chat.py](file://backend/app/schemas/chat.py)

**Section sources**
- [conversation.py](file://backend/app/models/conversation.py)
- [chat.py](file://backend/app/models/chat.py)
- [conversation.py](file://backend/app/schemas/conversation.py)
- [chat.py](file://backend/app/schemas/chat.py)

### Doubao AI Platform Integration
- Base URL verification and health checks
- Provider session bridging for OpenAI-compatible requests
- Unified interface for model selection and parameter forwarding
- Voice-auth research and integration guidance

Verification and documentation:
- Stack verification script validates Doubao endpoint reachability
- Base URL tests ensure correct provider configuration
- Integration specs define unified behavior across platforms

**Section sources**
- [verify_doubao_stack.py](file://backend/scripts/verify_doubao_stack.py)
- [test_doubao_base_url.py](file://backend/tests/test_doubao_base_url.py)
- [test_verify_doubao_stack.py](file://backend/tests/test_verify_doubao_stack.py)
- [doubao-unification-spec.md](file://docs/doubao-unification-spec.md)
- [doubao-voice-auth-research.md](file://docs/doubao-voice-auth-research.md)

## Dependency Analysis
- API depends on LLM service for business logic
- LLM service depends on:
  - Configuration for provider settings
  - Embedding utilities for vector operations
  - Models/Schemas for persistence and validation
  - Redis for rate limiting and caching
- Tests depend on verification scripts and integration specs

```mermaid
graph LR
API["ai.py"] --> SVC["llm_service.py"]
API --> CHATAPI["chat.py"]
SVC --> CFG["config.py"]
SVC --> EMB["embedding.py"]
SVC --> MODELS["models/*"]
SVC --> SCHEMAS["schemas/*"]
TESTS["tests/*"] --> VERIFY["verify_doubao_stack.py"]
DOCS["docs/*"] --> SVC
```

**Diagram sources**
- [ai.py](file://backend/app/api/ai.py)
- [chat.py](file://backend/app/api/chat.py)
- [llm_service.py](file://backend/app/services/llm_service.py)
- [config.py](file://backend/app/config.py)
- [embedding.py](file://backend/app/utils/embedding.py)
- [conversation.py](file://backend/app/models/conversation.py)
- [chat.py](file://backend/app/models/chat.py)
- [conversation.py](file://backend/app/schemas/conversation.py)
- [chat.py](file://backend/app/schemas/chat.py)
- [verify_doubao_stack.py](file://backend/scripts/verify_doubao_stack.py)
- [doubao-unification-spec.md](file://docs/doubao-unification-spec.md)

**Section sources**
- [ai.py](file://backend/app/api/ai.py)
- [chat.py](file://backend/app/api/chat.py)
- [llm_service.py](file://backend/app/services/llm_service.py)
- [config.py](file://backend/app/config.py)
- [embedding.py](file://backend/app/utils/embedding.py)
- [conversation.py](file://backend/app/models/conversation.py)
- [chat.py](file://backend/app/models/chat.py)
- [conversation.py](file://backend/app/schemas/conversation.py)
- [chat.py](file://backend/app/schemas/chat.py)
- [verify_doubao_stack.py](file://backend/scripts/verify_doubao_stack.py)
- [doubao-unification-spec.md](file://docs/doubao-unification-spec.md)

## Performance Considerations
- Token optimization
  - Truncate context windows to fit model limits
  - Summarize long conversations periodically
  - Use efficient prompt templates and minimal system instructions
- Streaming
  - Enable server-sent events to reduce perceived latency
  - Stream partial tokens to improve responsiveness
- Embedding efficiency
  - Batch embedding requests
  - Cache frequently used embeddings
  - Normalize vectors to improve similarity performance
- Rate limiting
  - Enforce per-user and per-model limits
  - Backoff and retry on throttling
- Provider selection
  - Choose smaller models for routine tasks
  - Reserve larger models for complex reasoning

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Provider connectivity failures
  - Verify Doubao base URL and credentials
  - Run stack verification script to check endpoint health
- Streaming timeouts
  - Increase client-side timeout and buffer sizes
  - Reduce model temperature and max tokens for faster responses
- Excessive token usage
  - Enable context pruning and summarization
  - Use smaller models for long conversations
- Embedding performance problems
  - Ensure batch sizes are tuned for throughput
  - Confirm vector store indexing and normalization
- Rate limit exceeded
  - Implement exponential backoff
  - Add queueing or request shaping

**Section sources**
- [verify_doubao_stack.py](file://backend/scripts/verify_doubao_stack.py)
- [test_doubao_base_url.py](file://backend/tests/test_doubao_base_url.py)
- [test_verify_doubao_stack.py](file://backend/tests/test_verify_doubao_stack.py)
- [test_embedding_service.py](file://backend/tests/test_embedding_service.py)

## Conclusion
The LLM integration service provides a robust, OpenAI-compatible interface backed by Doubao AI. It supports streaming, embeddings, RAG, and conversation context management while incorporating rate limiting, fallbacks, and cost optimization. The modular architecture enables easy extension and maintenance, with strong test coverage and integration documentation.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### API Usage Examples
- Chat Completions
  - Endpoint: POST /chat/completions
  - Fields: messages, model, temperature, max_tokens, stream
  - Streaming: enable stream=true for server-sent events
- Embeddings
  - Endpoint: POST /embeddings
  - Fields: input, model
  - Response: array of vectors

**Section sources**
- [ai.py](file://backend/app/api/ai.py)
- [chat.py](file://backend/app/api/chat.py)

### Model Parameter Tuning
- Temperature: controls randomness; lower values yield deterministic outputs
- Max tokens: limits response length; tune to balance completeness and cost
- Context window: adjust based on model capabilities and conversation length
- Model selection: choose smaller models for speed, larger ones for reasoning

**Section sources**
- [llm_service.py](file://backend/app/services/llm_service.py)
- [config.py](file://backend/app/config.py)

### Configuration Reference
- Provider base URLs and credentials
- Rate limits per user/model
- Streaming and embedding settings
- Redis connection for caching and rate limiting

**Section sources**
- [config.py](file://backend/app/config.py)
- [llm_service.py](file://backend/app/services/llm_service.py)