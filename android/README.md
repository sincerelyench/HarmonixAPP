# 合拍实验室 Android

用 Jetpack Compose 做的安卓客户端，业务规则与 iOS / 小程序相同，页面按 Material 3 收短。

- 底部：专属AI、合拍、心动、我的
- 虚拟对象：一句画像、一句描述、对话。性格来自档案理想对象画像
- 语音：点一次麦克风后一直听。停顿约 0.7 秒送出这一句，对方还在读时开口会打断。再点一次结束。转写走 `/ai/speech-to-text`，设备有朗读引擎时会把回复读出来。

```bash
cd android
./gradlew :core:test
./gradlew :app:assembleDebug
```

默认下载地址：`https://yqchen.blog/ha.apk`。本机调试包在 `android/app/build/outputs/apk/debug/app-debug.apk`。发布到东京机：`bash scripts/publish_ha_apk.sh`。

说明见 `docs/android-client.md`。
