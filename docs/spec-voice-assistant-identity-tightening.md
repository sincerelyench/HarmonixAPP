# Spec: Voice Assistant Identity Tightening

## Objective
统一 onboarding opening、实时语音和 iOS 语音/陪聊界面的对外身份为 `合拍语音助手`，并把 opening 文案从“泛说明”收紧成“有目的的产品开场”。

## Commands
- Backend tests: `cd backend && ../.venv/bin/python -m pytest tests/test_onboard_chat_service.py tests/test_provider_session_broker.py tests/test_voice_api.py`
- iOS build: `xcodebuild -project ios/harmonix/harmonix.xcodeproj -scheme harmonix -destination 'platform=iOS Simulator,name=iPhone 17 Pro' build`

## Project Structure
- `backend/app/services/onboard_chat_service.py`: onboarding opening 与正文 prompt
- `backend/app/services/provider_session_broker.py`: realtime provider visible bot identity
- `ios/harmonix/harmonix/VoiceChatView.swift`: 语音页面用户可见文案
- `ios/harmonix/harmonix/*`: 陪聊/统一会话页用户可见文案

## Code Style
- 小改动优先，不额外抽象
- 文案统一使用产品身份 `合拍语音助手`
- 不把 provider 名（豆包）暴露成产品 persona

## Testing Strategy
- 后端：定向 pytest，锁定 opening persona 与 realtime bot_name
- iOS：至少过编译；若有预存错误，明确标注是否与本次改动无关

## Boundaries
- Always: 统一用户可见身份、保持 onboarding 目标导向、跑定向验证
- Ask first: 新增依赖、改 API 合同、改多端业务流
- Never: 恢复 `和姐` / `豆包` 为对外 persona

## Success Criteria
- opening 明确是 `合拍语音助手`
- opening 文案在 2 句内表达“身份 + 目的 + 轻量切入口”
- iOS 语音/陪聊页不再出现 provider 身份冒头
- 后端测试通过，iOS 构建验证完成
