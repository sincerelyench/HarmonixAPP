package app.harmonix.android.ui

import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Mic
import androidx.compose.material.icons.automirrored.outlined.Send
import androidx.compose.material.icons.outlined.Stop
import androidx.compose.material3.Button
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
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
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import app.harmonix.core.ChatTurn
import app.harmonix.core.Product

@Composable
fun IntroScreen(onDone: (nickname: String, gender: String, age: Int) -> Unit, busy: Boolean) {
    var step by remember { mutableStateOf(0) }
    var nickname by remember { mutableStateOf("") }
    var gender by remember { mutableStateOf("male") }
    var ageText by remember { mutableStateOf("") }
    var agreed by remember { mutableStateOf(false) }
    val context = LocalContext.current
    val slides = listOf(
        "认真关系，不靠运气刷脸" to "先把期待说清楚，再看合不合拍。",
        "匹配可以解释" to "排序由固定规则完成，助手不打分、不改状态。",
        "确认之后还有人陪" to "心动只有一位。助手可以写草稿，不会替你发出去。",
    )
    Column(
        Modifier
            .fillMaxSize()
            .padding(24.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        Text("合拍实验室", style = MaterialTheme.typography.headlineMedium)
        Text("${step + 1} / 4", color = MaterialTheme.colorScheme.onSurfaceVariant)
        if (step < 3) {
            Text(slides[step].first, style = MaterialTheme.typography.titleLarge)
            Text(slides[step].second)
            Button(onClick = { step += 1 }, modifier = Modifier.fillMaxWidth()) { Text("继续") }
        } else {
            OutlinedTextField(nickname, { nickname = it }, label = { Text("怎么称呼你") }, modifier = Modifier.fillMaxWidth())
            OutlinedTextField(ageText, { ageText = it.filter { ch -> ch.isDigit() }.take(2) }, label = { Text("年龄") }, modifier = Modifier.fillMaxWidth())
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                FilterChip(gender == "male", { gender = "male" }, label = { Text("男") })
                FilterChip(gender == "female", { gender = "female" }, label = { Text("女") })
            }
            Row(verticalAlignment = Alignment.CenterVertically) {
                FilterChip(agreed, { agreed = !agreed }, label = { Text("同意协议") })
                TextButton(onClick = {
                    context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(Product.legalPage(Product.DEFAULT_BASE_URL, "terms"))))
                }) { Text("服务协议") }
                TextButton(onClick = {
                    context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(Product.legalPage(Product.DEFAULT_BASE_URL, "privacy"))))
                }) { Text("隐私政策") }
            }
            val age = ageText.toIntOrNull()
            val ready = nickname.isNotBlank() && age != null && age in 18..100 && agreed && !busy
            Button(
                onClick = { onDone(nickname.trim(), gender, age ?: return@Button) },
                enabled = ready,
                modifier = Modifier.fillMaxWidth(),
            ) { Text("开始我的故事") }
        }
    }
}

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
            .imePadding()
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
            IconButton(onClick = onMic, enabled = !busy) {
                Icon(if (listening) Icons.Outlined.Stop else Icons.Outlined.Mic, contentDescription = "麦克风")
            }
        }
        IconButton(onClick = onSend, enabled = !busy && value.isNotBlank()) {
            Icon(Icons.AutoMirrored.Outlined.Send, contentDescription = "发送")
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
