package app.harmonix.android

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.calculateEndPadding
import androidx.compose.foundation.layout.calculateStartPadding
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.ime
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Favorite
import androidx.compose.material.icons.outlined.Person
import androidx.compose.material.icons.outlined.People
import androidx.compose.material.icons.outlined.AutoAwesome
import androidx.compose.material3.Icon
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.lifecycle.viewmodel.compose.viewModel
import app.harmonix.android.ui.AiPage
import app.harmonix.android.ui.DemoLoginScreen
import app.harmonix.android.ui.HarmonixTheme
import app.harmonix.android.ui.HeartbeatPage
import app.harmonix.android.ui.IntroScreen
import app.harmonix.android.ui.MatchesPage
import app.harmonix.android.ui.NoticeHost
import app.harmonix.android.ui.ProfilePage
import app.harmonix.android.ui.VoiceStage
import app.harmonix.core.Product

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            HarmonixTheme {
                val model: HarmonixViewModel = viewModel()
                when {
                    !model.introSeen -> IntroScreen(
                        onDone = model::completeIntro,
                        busy = model.busy,
                        error = model.errorMessage,
                    )
                    !model.signedIn -> DemoLoginScreen(onLogin = model::loginDemo, busy = model.busy)
                    else -> MainShell(model)
                }
            }
        }
    }
}

@Composable
private fun MainShell(model: HarmonixViewModel) {
    val tabs = listOf(
        Product.MainTab.Ai to "专属AI",
        Product.MainTab.Matches to "合拍",
        Product.MainTab.Heartbeat to "心动",
        Product.MainTab.Profile to "我的",
    )
    val imeOpen = WindowInsets.ime.getBottom(LocalDensity.current) > 0
    val layoutDirection = LocalLayoutDirection.current
    Scaffold(
        bottomBar = {
            if (!imeOpen) NavigationBar {
                tabs.forEach { (tab, label) ->
                    NavigationBarItem(
                        selected = model.tab == tab,
                        onClick = { model.selectTab(tab) },
                        icon = {
                            Icon(
                                when (tab) {
                                    Product.MainTab.Ai -> Icons.Outlined.AutoAwesome
                                    Product.MainTab.Matches -> Icons.Outlined.People
                                    Product.MainTab.Heartbeat -> Icons.Outlined.Favorite
                                    Product.MainTab.Profile -> Icons.Outlined.Person
                                },
                                contentDescription = label,
                            )
                        },
                        label = { Text(label) },
                    )
                }
            }
        },
        snackbarHost = {
            NoticeHost(
                message = model.errorMessage,
                banner = model.banner,
                onConsumed = {
                    model.consumeError()
                    model.banner = null
                },
            )
        },
    ) { padding ->
        Box(
            Modifier
                .fillMaxSize()
                .padding(
                    start = padding.calculateStartPadding(layoutDirection),
                    top = padding.calculateTopPadding(),
                    end = padding.calculateEndPadding(layoutDirection),
                    bottom = if (imeOpen) 0.dp else padding.calculateBottomPadding(),
                )
                .imePadding(),
        ) {
            when (model.tab) {
                Product.MainTab.Ai -> AiPage(model)
                Product.MainTab.Matches -> MatchesPage(model)
                Product.MainTab.Heartbeat -> HeartbeatPage(model)
                Product.MainTab.Profile -> ProfilePage(model)
            }
            VoiceStage(
                phase = model.voicePhase,
                level = model.voiceLevel,
                caption = model.voiceCaption,
                onStop = model::stopMic,
            )
        }
    }
}
