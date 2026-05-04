# Doubao Voice Auth Research for iOS Direct-Connect

Purpose: record the current research findings, constraints, and recommended implementation strategy for Doubao realtime voice authentication in the Harmonix iOS direct-connect architecture.

Status:
- Scope: research and decision record only
- Decision state: approved for implementation as the current best-known plan
- Confidence: medium
- Important limitation: one key upstream API document is JavaScript-rendered and could not be fully extracted in this environment, so this document distinguishes between confirmed facts and inferred conclusions

## 1. Problem Statement

Harmonix is moving the iOS voice path from backend-proxied realtime transport to a direct provider connection model:

- Audio execution plane: iOS `<->` provider realtime
- Control and memory plane: iOS `<->` Harmonix backend `/api/v1/voice/*`
- Backend remains the source of truth for:
  - `voice_sessions`
  - `voice_turns`
  - `user_memories`
  - `user_memory_summaries`

The immediate authentication question is:

- Can Doubao issue a short-lived, session-scoped token suitable for provider direct-connect?
- If not, what is the least-bad production strategy for getting the iOS client authenticated without hardcoding long-lived secrets into the app bundle?

This document answers that question using the currently available public documentation and records the chosen interim strategy.

## 2. Architecture Constraints

The following constraints are treated as hard requirements for Harmonix:

- iOS should connect to the realtime provider directly for low-latency voice execution
- Backend must not proxy realtime audio for the direct-connect path
- Backend owns session ledger, committed turns, memory extraction, summary, and policy
- Provider is an execution layer, not the source of truth
- iOS must surface explicit errors when provider configuration is missing or provider connection cannot be established
- We should avoid baking long-lived provider credentials into the client when a server-issued alternative exists

These constraints imply a preferred ideal design:

1. iOS calls `/api/v1/voice/session/bootstrap`
2. Backend returns a short-lived provider credential
3. iOS connects to the provider directly with that credential
4. iOS commits final turns back to `/api/v1/voice/turns`
5. iOS finalizes via `/api/v1/voice/session/finalize`

The research task in this document is whether Doubao publicly exposes step 2 in a true short-lived form.

## 3. Sources Reviewed

The following sources were reviewed during this research pass:

### 3.1 Reviewed successfully

1. Doubao voice console FAQ
   - URL: `https://www.volcengine.com/docs/6561/196768`
   - Key topic: where to obtain `appid`, `cluster`, `token`, `authorization_type`, `secret_key`

2. Speech authentication methods
   - URL: `https://www.volcengine.com/docs/6561/107789`
   - Key topic: token auth vs signature auth

3. Doubao realtime iOS SDK doc
   - URL: `https://www.volcengine.com/docs/6561/1597646`
   - Extracted partially via `defuddle`
   - Key topic: required SDK initialization parameters and connection flow

4. Doubao docs index pages surfaced via the documentation sidebar content
   - Observed references to API management pages such as:
     - `ListAPIKeys`
     - `CreateAPIKey`
     - `DeleteAPIKey`
     - `UpdateAPIKey`

### 3.2 Not fully retrievable in this environment

1. Doubao realtime API integration doc
   - URL: `https://www.volcengine.com/docs/6561/1594356`
   - Limitation: page is JS-rendered; full content could not be extracted with the current toolchain

This matters because the missing page likely contains the most detailed provider event protocol, request schema, and possibly any advanced auth notes. Since it could not be fully read, any conclusion about the absence of temporary token support must be treated as "not found in available docs", not as an absolute proof that no such capability exists anywhere.

## 4. Confirmed Facts

This section records only statements directly supported by the reviewed docs.

### 4.1 Doubao uses application-level credentials

From the speech auth methods doc:

- `appid`, `access_token`, and `secret_key` are platform-assigned
- They are obtained through the console when creating/opening the application/service

This is a strong signal that the public auth model is application-scoped rather than per-session.

### 4.2 Public auth modes are `token` and `signature`

From the speech auth methods doc:

- Current auth methods are:
  - `token`
  - `signature`
- The doc explicitly recommends `token` because it is simpler

Implication:

- There is a standard bearer-style credential path available
- There is also an HMAC-based path requiring signing material

### 4.3 Signature auth requires stronger client-side secret exposure

From the speech auth methods doc:

- Signature mode requires:
  - `access_token`
  - `secret_key`
  - client-side HMAC generation

Implication:

- If iOS performs direct provider auth with `signature`, the device must possess `secret_key`
- This is worse than token-only from a credential exposure standpoint
- For Harmonix, `signature` is therefore not the preferred path unless required by some provider behavior not currently documented

### 4.4 Official iOS realtime path expects provider credentials on device

From the Doubao realtime iOS SDK doc, the SDK setup requires:

- `APPID`
- `APPKEY`
- `ACCESS TOKEN`
- `RESOURCE ID`
- `UID`
- dialog address and dialog URI

Implication:

- The official iOS SDK integration pattern assumes the device is given provider auth material directly
- The public doc does not describe a separate server exchange that turns a long-lived provider credential into a temporary session credential

### 4.5 No explicit temporary token API was found in reviewed public docs

In the docs we could inspect:

- We found console FAQ references to static credential acquisition
- We found auth methods for token/signature
- We found control-plane APIs for API key management
- We did not find a documented endpoint described as:
  - session token issuance
  - temporary realtime credential minting
  - STS-style voice session auth
  - provider direct-connect bootstrap token exchange

Important wording:

- This is a "not found" result, not a mathematical proof of non-existence
- It is still possible that:
  - the capability exists in a private doc
  - the capability is only visible in the console or sales support material
  - the capability exists in the JS-only API doc that could not be extracted here

## 5. Inferred Conclusions

The following conclusions are not directly stated by the docs but are the most reasonable engineering interpretation of the evidence.

### 5.1 There is no documented short-lived session credential flow we can rely on today

Reasoning chain:

1. Public docs emphasize application-level credentials from the console
2. Public auth methods are token/signature, not session-bootstrap token issuance
3. Official iOS SDK asks the client to configure provider credentials directly
4. No reviewed public doc describes a temporary credential exchange step

Working conclusion:

- Harmonix should not block the iOS direct-connect implementation waiting for a documented short-lived Doubao session token flow

### 5.2 `token` auth is the least-bad current choice

Reasoning chain:

1. `signature` requires `secret_key` on-device
2. `token` avoids shipping HMAC signing logic and secret key material to the client
3. The provider itself recommends token auth as the simpler path

Working conclusion:

- If we must send provider credentials to the device, use `token` auth instead of `signature`

### 5.3 We should move credential distribution from app-build time to backend-bootstrap time

Reasoning chain:

1. Hardcoding provider credentials in the iOS app bundle is operationally rigid and increases leak persistence
2. Even if the underlying provider credential is long-lived, backend-mediated distribution still improves:
   - rotation speed
   - environment separation
   - per-user access control
   - auditability
   - future migration to true temporary credentials

Working conclusion:

- Backend should return provider auth metadata during `/api/v1/voice/session/bootstrap`
- iOS should keep it in memory for the current voice session only
- iOS should not persist provider credentials to disk unless a hard runtime limitation forces it

## 6. Rejected Options

### 6.1 Reject: hardcode `APPID / APPKEY / ACCESS TOKEN` in iOS source

Why rejected:

- Requires app release to rotate
- Increases blast radius if the app bundle is extracted
- Makes environment switching awkward
- Conflicts with the desired backend-owned control plane

This remains possible as a fallback of last resort, but it is not the selected plan.

### 6.2 Reject: use `signature` auth in the first implementation

Why rejected:

- Pushes `secret_key` to the client
- Requires client-side signing implementation
- Does not solve the core security problem
- No evidence it gives a better operational story for the iOS SDK path

### 6.3 Reject: continue using backend `/api/v1/realtime/ws` as the voice transport path

Why rejected:

- Violates the target architecture boundary
- Keeps backend in the audio execution plane
- Prevents clean provider direct-connect semantics
- Hides provider misconfiguration errors behind backend-proxy behavior

## 7. Chosen Interim Strategy

This is the approved strategy to implement now.

### 7.1 Strategy name

Server-issued provider bootstrap for application-level credentials.

### 7.2 Practical meaning

The backend will not mint a true temporary provider token because we do not currently have evidence that Doubao publicly supports it.

Instead:

- Backend stores provider auth configuration in server environment/config
- iOS starts a voice session by calling `/api/v1/voice/session/bootstrap`
- Backend returns provider connection metadata and auth values needed by the Doubao iOS SDK
- iOS uses those values only for the active in-memory session
- iOS commits final turns and finalize calls back to Harmonix backend

### 7.3 Why this is acceptable for now

It preserves the most important architecture properties:

- direct provider audio path
- backend-owned session ledger
- backend-owned memory flywheel
- no backend audio proxy
- explicit provider configuration failure semantics

It does not fully solve the credential-exposure problem, but it improves the current situation materially compared with bundling credentials into the app.

### 7.4 Why this is better than client constants

Compared with compile-time client constants, backend bootstrap provides:

- central rotation without app release
- per-environment separation on the server
- auth-gated issuance only to logged-in app users
- cleaner observability and incident response
- easy migration path if Doubao later adds short-lived session token support

## 8. Selected Payload Shape

To support the chosen strategy, `/api/v1/voice/session/bootstrap` should be extended so `provider_session` can carry SDK-friendly auth fields.

Proposed response shape:

```json
{
  "session_id": "vs_123",
  "mode": "companion",
  "provider_session": {
    "provider": "doubao-realtime",
    "connection_mode": "client_managed_sdk",
    "ws_url": "wss://openspeech.bytedance.com",
    "ws_uri": "/api/v3/realtime/dialogue",
    "app_id": "...",
    "app_key": "...",
    "access_token": "...",
    "resource_id": "volc.speech.dialog",
    "session_token": null,
    "expires_at": null,
    "provider_session_id": null
  },
  "memory_context": {
    "summary_text": "- 偏好: ...",
    "memory_version": 4,
    "trait_freshness": ""
  },
  "system_policy": {
    "reply_style": "warm_concise",
    "interruptible": true,
    "no_scoring": true
  }
}
```

Notes:

- `connection_mode` should distinguish SDK-managed direct connect from plain WS-only direct connect
- `session_token` remains nullable for future compatibility
- `expires_at` should remain nullable until we have a real provider-issued session expiration concept
- `app_key` and `access_token` being present here is an intentional interim decision, not an ideal end state

## 9. Runtime Rules for iOS

If we implement the chosen strategy, iOS should follow these rules.

### 9.1 Credential handling

- Provider credentials returned by bootstrap should remain in memory only
- They should not be written into `UserDefaults`, files, or keychain unless required for a future reconnect/resume feature
- App relaunch should obtain fresh bootstrap metadata again

### 9.2 Error handling

iOS must not fake a connected voice state before bootstrap and provider engine start both succeed.

Expected blocking errors:

- `PROVIDER_NOT_CONFIGURED`
  - User-facing copy: provider is not configured
  - UI behavior: enter error state, do not show listening state

- `PROVIDER_UNAVAILABLE`
  - User-facing copy: provider temporarily unavailable
  - UI behavior: enter error state with retry

- Provider SDK init/start failure
  - User-facing copy: cannot connect to Doubao realtime
  - UI behavior: enter error state with retry

### 9.3 Session lifecycle

1. iOS requests mic permission
2. iOS calls bootstrap
3. iOS configures Doubao SDK from bootstrap metadata
4. iOS starts realtime session directly with provider
5. For each completed turn, iOS commits final turn text to `/voice/turns`
6. On end, iOS calls `/voice/session/finalize`

## 10. Security Assessment

This section is intentionally candid.

### 10.1 What this strategy improves

- Avoids shipping long-lived provider credentials in the repo and compiled binary by default
- Makes credential rotation operationally simple on the server side
- Allows server-side gating before issuing provider auth
- Keeps provider auth separate from app auth and business logic

### 10.2 What this strategy does not solve

- Once the backend returns provider credentials to the client, the device still possesses them
- A determined attacker with a compromised device or traffic instrumentation may still capture those credentials
- This is not equivalent to a true short-lived session credential model

### 10.3 Why it is still the recommended interim state

Because the alternatives are worse under current evidence:

- client hardcode is worse operationally
- signature auth is worse from a secret-disclosure standpoint
- backend audio proxy violates the target architecture

## 11. Future Upgrade Path

If Doubao later exposes a documented temporary token or session issuance API, Harmonix should adopt it without changing the broader control-plane contract.

### 11.1 Why the current design is future-safe

The bootstrap endpoint already exists specifically to abstract provider connect details from the iOS app.

That means the future migration can be:

1. keep iOS calling `/api/v1/voice/session/bootstrap`
2. change backend `ProviderSessionBroker` implementation only
3. replace `app_key/access_token` with a true short-lived `session_token`
4. keep `/voice/turns` and `/voice/session/finalize` unchanged

### 11.2 Desired future state

Ideal future `provider_session`:

```json
{
  "provider": "doubao-realtime",
  "connection_mode": "client_managed_sdk",
  "ws_url": "wss://openspeech.bytedance.com",
  "ws_uri": "/api/v3/realtime/dialogue",
  "session_token": "short_lived_token",
  "expires_at": "2026-04-23T10:00:00Z",
  "provider_session_id": "prov_xxx"
}
```

At that point, `app_key` and long-lived `access_token` should disappear from the app-facing contract.

## 12. Implementation Decision Record

The current approved implementation decision is:

- Use the official Doubao iOS SDK path for provider direct-connect
- Use token-based provider auth, not signature auth
- Extend `/api/v1/voice/session/bootstrap` to return the provider values required by the SDK
- Keep those values server-configured and server-issued
- Treat them as in-memory session data on iOS
- Do not block the migration waiting for undocumented temporary-token support

## 13. Open Questions

These questions remain open and should be revisited if more vendor information becomes available.

1. Does the JS-only realtime API doc mention a temporary session credential flow that was not accessible in this environment?
2. Does Volcengine support a temporary voice session token through console, private beta, or support channel even if it is not obvious in public docs?
3. Does the Doubao iOS SDK truly require both `APPKEY` and `ACCESS TOKEN` at runtime for the direct-connect flow, or are there alternative credential combinations?
4. Does the provider expose a concept of explicit session expiration that should map to `expires_at` in the control plane?

## 14. Recommended Next Steps

1. Implement the interim bootstrap-issued provider auth strategy now.
2. Add explicit bootstrap failure mapping for missing provider config in iOS UI.
3. Update `docs/voice-control-plane.md` once implementation starts so the response schema matches the approved auth strategy.
4. If needed, ask Volcengine support a direct question:
   - "Does Doubao realtime voice provide a short-lived session token or temporary credential issuance API for client direct-connect on iOS SDK?"
5. If support confirms such a feature exists, update only backend provider-session issuance first, leaving the iOS control-plane contract mostly stable.

## 15. Summary

Short version:

- We did not find public documentation proving a short-lived Doubao voice session token flow.
- We did find clear evidence of application-level credentials (`appid`, `access_token`, `secret_key`) and official client-side SDK configuration with provider auth material.
- Therefore the recommended interim design is server-issued bootstrap distribution of provider auth values, using token auth, with iOS keeping them in memory only.
- This is not the ideal security model, but it is the best currently-supported model that still preserves the correct direct-connect architecture.

## 16. Runtime Sequencing Note (2026-05)

During iOS runtime debugging for onboarding opening playback, we confirmed a directive sequencing rule that is easy to miss in `SEDialogWorkModeDelegateChatTtsText` mode:

- Each round must explicitly choose one TTS trigger path before expecting playback.
- `UseClientTriggerTts` is required for client-triggered audio (`SayHello`, `ChatTtsText`).
- `UseServerTriggerTts` is required for server-generated reply audio.
- If neither is selected for a round, text may still arrive but TTS playback will not start.

Practical impact for Harmonix iOS:

- Onboarding opening playback (`SayHello`) should first send `SEDirectiveDialogUseClientTriggerTts`, then `SEDirectiveEventSayHello` with `{"content": "..."}`.
- Normal reply playback keeps using the server-triggered path selected after user final ASR.
