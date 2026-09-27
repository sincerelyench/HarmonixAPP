# 合拍实验室 Android

用 Jetpack Compose 做的安卓客户端，业务规则与 iOS / 小程序相同，页面按 Material 3 收短。

- 底部：专属AI、合拍、心动、我的
- 虚拟对象：一句画像、一句描述、对话。性格来自档案理想对象画像
- 语音：系统语音识别，只有点麦克风才开始听

```bash
cd android
./gradlew :core:test
./gradlew :app:assembleDebug
```

默认下载地址：`https://yqchen.blog/ha.apk`。本机调试包在 `android/app/build/outputs/apk/debug/app-debug.apk`。发布到东京机：`bash scripts/publish_ha_apk.sh`。

说明见 `docs/android-client.md`。
