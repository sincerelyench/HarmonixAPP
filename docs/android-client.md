# Android client

Native Android app in `android/`. It talks to the same Harmonix API as iOS (`/api/v1`, default `https://yqchen.blog/ha/api/v1`). It does not replace iOS or the miniprogram.

## Screens

First launch is a four-scene viewing sequence (letterbox, scan line). Pages 1–3 use 「下一页」. Only the last page uses 「开始进入我的旅程」. The line under the button is 「进入 AI，陪伴你的旅程」. Scene 4 asks for nickname, age, gender, and consent. The button stays above the keyboard. `onboarding_stage=intro_seen` is sent only when the current stage is empty or `init`.

Bottom bar: 专属AI | 合拍 | 心动 | 我的.

专属AI uses the same four modes: 完善档案 | 陪伴 | 吸引力提升 | 理想对象. After the plan is confirmed, 吸引力提升 shows one thing for today: a short Chinese title, how to do it, a search line for one article, a search line for one short video, and that nothing needs uploading. Feedback is 全部做完 / 做了一部分 / 今天做不动. A partial or blocked mark stays on that same task; finishing it moves to the next one. Notes go in 「写下今天做了什么」. English words in stored task titles are shown in Chinese. The page does not list the coach chat. The ideal-partner title follows gender (女友 / 男友 / 对象). The page is intentionally short: portrait line, one description, then chat. Personality is filled from `ideal_partner_profile` via `apply_portrait`. A missing portrait returns the server error and does not invent a template persona.

合拍 keeps three lists (候选 / 已表达 / 收到的心动). Photo unlock and plans A/C are labeled 演示支付. 心动 shows at most one partner. AI suggestion chips only fill the draft.

Voice does not use Doubao realtime dialog. 「语音」opens SAUC streaming ASR from `POST /voice/session/bootstrap` (`mode=listening_record`): audio goes out in 200ms pieces and the words appear while you are still talking. 「说完了」 sends the last piece and uses that transcript immediately. If streaming is unavailable, it falls back to `POST /ai/speech-to-text`. Heard text is written into the box and, except 倾听, sent as the next turn. 倾听 still ends with 「我说完了」 on `/voice/text-turn`. A reply is spoken from the first clause, not after the whole answer is written. If the device has no text-to-speech engine, the voice screen closes as soon as the words are sent so the answer can appear in the chat. Opening the keyboard hides the bottom bar and lifts the input once, so the field sits above the keyboard.

## Build

```bash
cd android
./gradlew :core:test
./gradlew :app:assembleDebug
```

`:core:test` does not need the Android SDK. `assembleDebug` needs Android SDK 35. Open the `android/` directory in Android Studio, or set `ANDROID_HOME` and `android/local.properties` (`sdk.dir=...`).

Demo login codes remain `101`–`105`.

## Install package

Default public URL: `https://yqchen.blog/ha.apk`.

Local debug build: `android/app/build/outputs/apk/debug/app-debug.apk`.

Publish to the Tokyo host (needs SSH as `ubuntu@8.216.53.29`, and the nginx exact location above `location /`):

```bash
bash scripts/publish_ha_apk.sh
```
