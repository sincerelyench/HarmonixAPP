# Android client

Native Android app in `android/`. It talks to the same Harmonix API as iOS (`/api/v1`, default `https://yqchen.blog/ha/api/v1`). It does not replace iOS or the miniprogram.

## Screens

First launch is a four-scene viewing sequence (letterbox, scan line). Pages 1–3 use 「下一页」. Only the last page uses 「开始进入我的旅程」. The line under the button is 「进入 AI，陪伴你的旅程」. Scene 4 asks for nickname, age, gender, and consent. The button stays above the keyboard. `onboarding_stage=intro_seen` is sent only when the current stage is empty or `init`.

Bottom bar: 专属AI | 合拍 | 心动 | 我的.

专属AI uses the same four modes: 完善档案 | 陪伴 | 吸引力提升 | 理想对象. 吸引力提升 shows a short Chinese reason and at most three things to do today, without English words, digits, or bullet marks. The ideal-partner title follows gender (女友 / 男友 / 对象). The page is intentionally short: portrait line, one description, then chat. Personality is filled from `ideal_partner_profile` via `apply_portrait`. A missing portrait returns the server error and does not invent a template persona.

合拍 keeps three lists (候选 / 已表达 / 收到的心动). Photo unlock and plans A/C are labeled 演示支付. 心动 shows at most one partner. AI suggestion chips only fill the draft.

Voice uses Android `SpeechRecognizer` (not Doubao realtime). Every composer has 「语音」 and 「发送」. The mic starts only when 「语音」 is tapped, and the words land in the input box; the user still taps 「发送」. 倾听 ends with 「我说完了」 and stays on `/voice/text-turn`. Opening the keyboard hides the bottom bar and lifts the input once, so the field sits above the keyboard.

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
