# Onboarding Experience Coordination

<cite>
**Referenced Files in This Document**
- [onboard_chat_service.py](file://backend/app/services/onboard_chat_service.py)
- [companion_service.py](file://backend/app/services/companion_service.py)
- [chat.py](file://backend/app/api/chat.py)
- [companion.py](file://backend/app/api/companion.py)
- [chat.py](file://backend/app/models/chat.py)
- [chat.py](file://backend/app/schemas/chat.py)
- [Services.swift](file://ios/harmonix/harmonix/Services.swift)
- [OnboardingView.swift](file://ios/harmonix/harmonix/OnboardingView.swift)
- [Onboarding.tsx](file://frontend/src/pages/Onboarding.tsx)
- [onboarding.json](file://miniprogram/pages/onboarding/onboarding.json)
- [ai-conversation-convergence-task-list.md](file://docs/ai-conversation-convergence-task-list.md)
- [system-context-l2.md](file://docs/system-context-l2.md)
- [agent-error-prevention.md](file://docs/agent-error-prevention.md)
- [test_onboard_chat_service.py](file://backend/tests/test_onboard_chat_service.py)
- [test_companion_service.py](file://backend/tests/test_companion_service.py)
</cite>

## Table of Contents
1. [Introduction](#introduction)
2. [System Architecture](#system-architecture)
3. [Core Components](#core-components)
4. [Onboarding Chat Service](#onboarding-chat-service)
5. [Companion AI Integration](#companion-ai-integration)
6. [Progressive Onboarding Workflows](#progressive-onboarding-workflows)
7. [Cross-Platform Synchronization](#cross-platform-synchronization)
8. [Data Flow and Processing](#data-flow-and-processing)
9. [Error Handling and Isolation](#error-handling-and-isolation)
10. [Testing and Validation](#testing-and-validation)
11. [Conclusion](#conclusion)

## Introduction

The Harmonix onboarding experience coordination system represents a sophisticated multi-platform user onboarding solution designed to provide consistent and engaging user experiences across iOS, Android, web, and mini-program platforms. This system integrates advanced AI capabilities through dedicated onboarding chat services and companion AI interactions, ensuring seamless progression through structured onboarding workflows while maintaining platform-specific optimizations.

The system operates on a unified conversation architecture that converges previously fragmented onboarding chat histories, companion chat histories, and voice session histories into a single canonical conversation system. This convergence enables real-time synchronization of user progress, maintains engagement through intelligent AI companions, and provides comprehensive onboarding data tracking across all supported platforms.

## System Architecture

The onboarding coordination system follows a distributed microservices architecture with clear separation of concerns between onboarding-specific chat services and companion AI integration. The architecture supports real-time streaming interactions through Server-Sent Events (SSE) and maintains strict isolation between different conversation modes to prevent cross-contamination of onboarding and companion session states.

```mermaid
graph TB
subgraph "Frontend Platforms"
IOS[iOS Application]
WEB[Web Application]
MINIPROGRAM[Mini Program]
ANDROID[Android Application]
end
subgraph "Backend Services"
ONBOARD_SERVICE[Onboard Chat Service]
COMPANION_SERVICE[Companion Service]
LLM_SERVICE[LLM Service]
REDIS[(Redis Cache)]
end
subgraph "Data Layer"
DATABASE[(PostgreSQL Database)]
VOICE_LEDGER[Voice Ledger Service]
end
IOS --> ONBOARD_SERVICE
WEB --> ONBOARD_SERVICE
MINIPROGRAM --> ONBOARD_SERVICE
ANDROID --> ONBOARD_SERVICE
ONBOARD_SERVICE --> LLM_SERVICE
ONBOARD_SERVICE --> REDIS
ONBOARD_SERVICE --> DATABASE
subgraph "Companion Integration"
COMPANION_SERVICE --> LLM_SERVICE
COMPANION_SERVICE --> REDIS
COMPANION_SERVICE --> DATABASE
end
LLM_SERVICE --> DATABASE
REDIS --> DATABASE
```

**Diagram sources**
- [onboard_chat_service.py](file://backend/app/services/onboard_chat_service.py)
- [companion_service.py](file://backend/app/services/companion_service.py)
- [chat.py](file://backend/app/api/chat.py)
- [companion.py](file://backend/app/api/companion.py)

## Core Components

The onboarding system comprises several interconnected components that work together to deliver a cohesive user experience. Each component serves a specific purpose in the onboarding journey while maintaining compatibility with the broader system architecture.

### Onboarding Chat Service

The onboarding chat service provides specialized conversational AI capabilities tailored specifically for user onboarding workflows. Unlike traditional chat systems, this service focuses exclusively on collecting user preferences, understanding personality traits, and guiding users through structured onboarding sequences.

### Companion AI Service

The companion AI service delivers ongoing conversational support beyond the initial onboarding phase. It maintains persistent conversation histories, provides personalized recommendations, and offers continuous engagement through intelligent dialogue management.

### Cross-Platform API Layer

The API layer provides unified endpoints for all frontend platforms, ensuring consistent behavior regardless of the user's chosen platform. This abstraction layer handles platform-specific differences while maintaining core functionality consistency.

### Data Synchronization Engine

A sophisticated data synchronization engine manages state consistency across platforms, ensuring that user progress, preferences, and conversation histories remain synchronized in real-time.

**Section sources**
- [onboard_chat_service.py](file://backend/app/services/onboard_chat_service.py)
- [companion_service.py](file://backend/app/services/companion_service.py)
- [chat.py](file://backend/app/api/chat.py)
- [companion.py](file://backend/app/api/companion.py)

## Onboarding Chat Service

The onboarding chat service represents the cornerstone of the user onboarding experience, providing intelligent conversational guidance through structured onboarding workflows. This service operates independently from companion conversations to maintain clear boundaries between onboarding and ongoing relationship phases.

### Service Architecture

The onboarding chat service implements a stateful conversation management system that tracks user progress through predefined onboarding stages. Each conversation session maintains context while adhering to strict onboarding protocols that prevent leakage into companion conversation spaces.

```mermaid
classDiagram
class OnboardChatService {
+getSession(user_id) OnboardSession
+streamChat(message, session_id) AsyncGenerator
+extractTraits(session_id) UserTraits
+validateCompletion(session_id) boolean
-redis_client Redis
-llm_client LLM
-session_timeout int
}
class OnboardSession {
+session_id string
+user_id string
+current_stage string
+conversation_history list
+completion_status boolean
+created_at datetime
+updated_at datetime
}
class StreamEvent {
+type string
+text string
+meta object
+done boolean
}
OnboardChatService --> OnboardSession : manages
OnboardChatService --> StreamEvent : produces
```

**Diagram sources**
- [onboard_chat_service.py](file://backend/app/services/onboard_chat_service.py)

### Conversation Flow Management

The service orchestrates complex conversation flows that adapt based on user responses and onboarding progress. It maintains conversation context while dynamically adjusting questioning strategies to optimize user engagement and data collection efficiency.

### Trait Extraction and Analysis

Advanced natural language processing capabilities enable automatic extraction of user personality traits, preferences, and behavioral patterns from conversation content. This extracted data informs subsequent onboarding recommendations and companion AI interactions.

**Section sources**
- [onboard_chat_service.py](file://backend/app/services/onboard_chat_service.py)
- [test_onboard_chat_service.py](file://backend/tests/test_onboard_chat_service.py)

## Companion AI Integration

The companion AI service provides ongoing conversational support that extends beyond initial onboarding, maintaining persistent engagement through intelligent dialogue management and personalized interaction patterns.

### Session Management Architecture

Unlike onboarding sessions that operate on a per-user basis, companion sessions utilize UUID-based session identifiers, enabling users to maintain multiple concurrent conversation sessions. This design supports complex user scenarios where multiple ongoing conversations may be active simultaneously.

```mermaid
sequenceDiagram
participant User as User
participant Companion as CompanionService
participant Redis as Redis Cache
participant LLM as LLM Service
User->>Companion : Start new session
Companion->>Redis : Create session with UUID
Redis-->>Companion : Session created
Companion->>LLM : Process opening message
LLM-->>Companion : AI response
Companion->>User : Send response
loop Throughout conversation
User->>Companion : Send message
Companion->>Redis : Update session state
Companion->>LLM : Process message
LLM-->>Companion : AI response
Companion->>User : Stream response
end
User->>Companion : End session
Companion->>Redis : Mark session complete
```

**Diagram sources**
- [companion_service.py](file://backend/app/services/companion_service.py)
- [system-context-l2.md](file://docs/system-context-l2.md)

### Isolation and Security Measures

Strict isolation mechanisms prevent cross-contamination between onboarding and companion conversation states. Different Redis key prefixes, distinct system prompts, and separate session management logic ensure complete separation between these two conversation modes.

### Engagement Optimization

The companion service employs sophisticated engagement strategies including personalized greeting patterns, contextual conversation starters, and adaptive response timing to maximize user retention and satisfaction during ongoing interactions.

**Section sources**
- [companion_service.py](file://backend/app/services/companion_service.py)
- [system-context-l2.md](file://docs/system-context-l2.md)
- [agent-error-prevention.md](file://docs/agent-error-prevention.md)

## Progressive Onboarding Workflows

The progressive onboarding system implements structured workflows that guide users through increasingly complex interaction patterns, gradually introducing them to the full range of Harmonix features and capabilities.

### Staged Progression Model

Onboarding progresses through carefully designed stages, each introducing new concepts and interaction patterns while building upon previously learned behaviors. The system adapts progression speed based on user engagement metrics and comprehension indicators.

### Adaptive Questioning Strategies

Intelligent questioning algorithms adjust difficulty and focus based on user responses, ensuring optimal learning efficiency while maintaining engagement. The system employs spaced repetition principles to reinforce key concepts at optimal intervals.

### Multi-Dimensional Trait Assessment

Beyond simple preference collection, the onboarding system assesses multiple personality dimensions including communication styles, social tendencies, and interaction preferences. This comprehensive assessment enables more accurate recommendation generation and companion AI personalization.

**Section sources**
- [ai-conversation-convergence-task-list.md](file://docs/ai-conversation-convergence-task-list.md)
- [system-context-l2.md](file://docs/system-context-l2.md)

## Cross-Platform Synchronization

The system ensures seamless user experience continuity across all supported platforms through sophisticated synchronization mechanisms that maintain consistent state, progress tracking, and conversation continuity.

### Real-Time State Synchronization

Advanced WebSocket and Server-Sent Events (SSE) infrastructure enables real-time synchronization of user states across platforms. Changes made on one platform immediately propagate to others, ensuring consistent user experience regardless of device or browser.

### Conflict Resolution Strategies

When conflicts arise from simultaneous updates across platforms, the system employs conflict resolution algorithms that prioritize user intent while maintaining data consistency. These strategies prevent race conditions and ensure logical progression through onboarding workflows.

### Platform-Specific Optimizations

While maintaining core functionality consistency, the system incorporates platform-specific optimizations including native mobile push notifications, web browser local storage management, and mini-program-specific interaction patterns.

```mermaid
flowchart TD
Start([User Action on Platform A]) --> DetectChange["Detect State Change"]
DetectChange --> Broadcast["Broadcast to Sync Cluster"]
Broadcast --> ValidateConflict{"Potential Conflict?"}
ValidateConflict --> |No| ApplyChange["Apply Change Locally"]
ValidateConflict --> |Yes| ResolveConflict["Resolve Conflict Algorithm"]
ResolveConflict --> ApplyChange
ApplyChange --> UpdateOtherPlatforms["Update Other Platforms"]
UpdateOtherPlatforms --> NotifyUsers["Notify Users of Changes"]
NotifyUsers --> End([Consistent State Achieved])
```

**Diagram sources**
- [Services.swift](file://ios/harmonix/harmonix/Services.swift)
- [OnboardingView.swift](file://ios/harmonix/harmonix/OnboardingView.swift)
- [Onboarding.tsx](file://frontend/src/pages/Onboarding.tsx)

**Section sources**
- [Services.swift](file://ios/harmonix/harmonix/Services.swift)
- [OnboardingView.swift](file://ios/harmonix/harmonix/OnboardingView.swift)
- [Onboarding.tsx](file://frontend/src/pages/Onboarding.tsx)
- [onboarding.json](file://miniprogram/pages/onboarding/onboarding.json)

## Data Flow and Processing

The onboarding system processes vast amounts of conversational data through sophisticated pipelines that extract meaningful insights while maintaining user privacy and system performance.

### Conversation Processing Pipeline

Raw conversation data undergoes multi-stage processing including real-time sentiment analysis, topic classification, and personality trait extraction. Each stage builds upon previous analyses to create comprehensive user profiles that inform subsequent system behavior.

### Memory Management and Caching

Intelligent caching strategies balance memory efficiency with accessibility needs. Frequently accessed conversation contexts remain in high-speed cache while historical data is archived to persistent storage, ensuring optimal system performance across all user volumes.

### Privacy-Preserving Data Handling

All data processing adheres to strict privacy guidelines including differential privacy techniques, secure multi-party computation, and user-consent-based data sharing. Personal identifiable information is minimized and aggregated to protect user privacy while maintaining system functionality.

**Section sources**
- [chat.py](file://backend/app/models/chat.py)
- [chat.py](file://backend/app/schemas/chat.py)

## Error Handling and Isolation

The system implements comprehensive error handling mechanisms designed to maintain service availability and user trust even under adverse conditions. Strict isolation protocols prevent cascading failures and ensure graceful degradation when individual components encounter issues.

### Failure Isolation Protocols

Critical isolation measures prevent failure propagation between onboarding and companion services. Network partitions, service outages, and data corruption events are contained within affected service boundaries, protecting overall system stability.

### Graceful Degradation Strategies

When primary services become unavailable, the system automatically switches to degraded modes that preserve essential functionality while alerting users to service limitations. These strategies ensure minimal disruption to user onboarding progress.

### Monitoring and Alerting Systems

Comprehensive monitoring infrastructure tracks system health, user impact, and performance metrics in real-time. Automated alerting systems notify operators of potential issues before they significantly impact user experience.

**Section sources**
- [agent-error-prevention.md](file://docs/agent-error-prevention.md)
- [test_companion_service.py](file://backend/tests/test_companion_service.py)

## Testing and Validation

The onboarding system employs rigorous testing methodologies including unit tests, integration tests, and end-to-end validation to ensure reliability and performance across all supported platforms and scenarios.

### Comprehensive Test Coverage

Automated testing frameworks validate critical onboarding workflows, conversation logic, and cross-platform synchronization mechanisms. Tests simulate various user interaction patterns, network conditions, and system failure scenarios to ensure robust system behavior.

### Performance Benchmarking

Regular performance testing evaluates system responsiveness, throughput capacity, and resource utilization under realistic load conditions. These benchmarks guide optimization efforts and capacity planning decisions.

### User Experience Validation

Continuous user experience validation ensures that onboarding workflows meet established usability standards and user satisfaction targets. Feedback loops incorporate user behavior analytics to continuously improve onboarding effectiveness.

**Section sources**
- [test_onboard_chat_service.py](file://backend/tests/test_onboard_chat_service.py)
- [test_companion_service.py](file://backend/tests/test_companion_service.py)

## Conclusion

The Harmonix onboarding experience coordination system represents a sophisticated approach to cross-platform user onboarding that successfully balances consistency, engagement, and scalability. Through careful architectural design, strict isolation protocols, and comprehensive synchronization mechanisms, the system delivers exceptional user experiences while maintaining technical excellence.

The convergence toward a unified conversation architecture positions the system for future enhancements while providing immediate benefits in terms of reduced complexity, improved maintenance, and enhanced user experiences. The integration of advanced AI capabilities, progressive workflow design, and cross-platform synchronization establishes a foundation for continued innovation in digital relationship building technologies.

As the system continues to evolve, its modular architecture and comprehensive testing infrastructure will support rapid iteration and feature expansion while maintaining the high standards of reliability and user experience that define the Harmonix platform.