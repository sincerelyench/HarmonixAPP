package app.harmonix.android.ui

import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.ui.graphics.Color
import app.harmonix.android.VoicePhase
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Mic
import androidx.compose.material.icons.automirrored.outlined.Send
import androidx.compose.material.icons.outlined.Stop
import androidx.compose.material3.Button
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import app.harmonix.core.ChatTurn
import app.harmonix.core.Product

@Composable
fun DemoLoginScreen(onLogin: (String) -> Unit, busy: Boolean) {
    Column(
        Modifier
            .fillMaxSize()
            .padding(24.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Text("选择演示身份", style = MaterialTheme.typography.headlineMedium)
        Text("101～105 是同一套演示用户。")
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Product.DEMO_CODES.forEach { code ->
                Button(onClick = { onLogin(code) }, enabled = !busy) { Text(code) }
            }
        }
    }
}

@Composable
fun ChatList(messages: List<ChatTurn>, modifier: Modifier = Modifier) {
    val state = rememberLazyListState()
    LaunchedEffect(messages.size, messages.lastOrNull()?.content) {
        if (messages.isNotEmpty()) state.animateScrollToItem(messages.lastIndex)
    }
    LazyColumn(state = state, modifier = modifier, verticalArrangement = Arrangement.spacedBy(8.dp)) {
        items(messages) { msg ->
            val mine = msg.role == "user"
            Row(Modifier.fillMaxWidth(), horizontalArrangement = if (mine) Arrangement.End else Arrangement.Start) {
                Surface(
                    color = if (mine) MaterialTheme.colorScheme.primaryContainer else MaterialTheme.colorScheme.surfaceVariant,
                    shape = MaterialTheme.shapes.large,
                ) {
                    Text(msg.content.ifBlank { "…" }, modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp))
                }
            }
        }
    }
}

@Composable
fun VoiceStage(
    phase: VoicePhase,
    level: Float,
    caption: String,
    onStop: () -> Unit,
) {
    if (phase == VoicePhase.Idle) return
    val pulse = rememberInfiniteTransition(label = "voice")
    val breath by pulse.animateFloat(
        initialValue = 0.35f,
        targetValue = 1f,
        animationSpec = infiniteRepeatable(tween(900, easing = LinearEasing), RepeatMode.Reverse),
        label = "breath",
    )
    val scrim = remember { MutableInteractionSource() }
    Box(
        Modifier
            .fillMaxSize()
            .background(Color(0xCC05060A))
            .clickable(interactionSource = scrim, indication = null) {},
        contentAlignment = Alignment.Center,
    ) {
        Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(16.dp)) {
            Canvas(Modifier.size(180.dp)) {
                val radius = size.minDimension * (0.28f + level * 0.22f + breath * 0.12f)
                drawCircle(Color(0x338FE7FF), radius = radius * 1.35f)
                drawCircle(Color(0x668FE7FF), radius = radius)
                drawCircle(Color(0xFF8FE7FF), radius = radius * 0.45f)
            }
            Text(
                caption.ifBlank { "正在听你说" },
                color = Color.White,
                style = MaterialTheme.typography.titleMedium,
            )
            when (phase) {
                VoicePhase.Listening -> Button(onClick = onStop) { Text("说完了") }
                VoicePhase.Speaking -> Button(onClick = onStop) { Text("停止") }
                else -> Text("请稍等", color = Color(0xFF8B97A8))
            }
        }
    }
}

@Composable
fun Composer(
    value: String,
    onValue: (String) -> Unit,
    onSend: () -> Unit,
    busy: Boolean,
    placeholder: String,
    listening: Boolean = false,
    onMic: (() -> Unit)? = null,
) {
    Row(
        Modifier
            .fillMaxWidth()
            .padding(horizontal = 12.dp, vertical = 8.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        OutlinedTextField(
            value = value,
            onValueChange = onValue,
            modifier = Modifier.weight(1f),
            placeholder = { Text(placeholder) },
            maxLines = 4,
        )
        if (onMic != null) {
            TextButton(onClick = onMic, enabled = !busy) {
                Icon(
                    if (listening) Icons.Outlined.Stop else Icons.Outlined.Mic,
                    contentDescription = null,
                )
                Text(if (listening) "停止" else "语音")
            }
        }
        TextButton(onClick = onSend, enabled = !busy && value.isNotBlank()) {
            Icon(Icons.AutoMirrored.Outlined.Send, contentDescription = null)
            Text("发送")
        }
    }
}

@Composable
fun NoticeHost(message: String?, banner: String?, onConsumed: () -> Unit) {
    val snack = remember { SnackbarHostState() }
    LaunchedEffect(message, banner) {
        val text = message ?: banner
        if (!text.isNullOrBlank()) {
            snack.showSnackbar(text)
            onConsumed()
        }
    }
    SnackbarHost(snack)
}
