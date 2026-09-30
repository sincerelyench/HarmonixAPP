package app.harmonix.android.ui

import android.content.Intent
import android.net.Uri
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.ime
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.only
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.union
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.layout.WindowInsetsSides
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.harmonix.core.Product

private val Night = Color(0xFF05060A)
private val Cyan = Color(0xFF8FE7FF)
private val Mist = Color(0xFFD5DEE8)
private val Dim = Color(0xFF8B97A8)

private data class Scene(val kicker: String, val title: String, val line: String)

private val scenes = listOf(
    Scene("01", "认真关系", "不靠运气刷脸。先把期待看清楚。"),
    Scene("02", "合拍可以解释", "排序由规则完成。AI 不打分，也不改状态。"),
    Scene("03", "之后还有人陪", "心动只有一位。草稿留给你自己发送。"),
)

@Composable
fun IntroScreen(
    onDone: (nickname: String, gender: String, age: Int) -> Unit,
    busy: Boolean,
    error: String?,
) {
    var step by remember { mutableIntStateOf(0) }
    var nickname by remember { mutableStateOf("") }
    var gender by remember { mutableStateOf("male") }
    var ageText by remember { mutableStateOf("") }
    var agreed by remember { mutableStateOf(false) }
    var hint by remember { mutableStateOf<String?>(null) }
    val context = LocalContext.current
    val pulse = rememberInfiniteTransition(label = "glow")
    val glow by pulse.animateFloat(
        initialValue = 0.25f,
        targetValue = 0.7f,
        animationSpec = infiniteRepeatable(tween(2800, easing = LinearEasing), RepeatMode.Reverse),
        label = "glowAlpha",
    )
    val scan by pulse.animateFloat(
        initialValue = 0f,
        targetValue = 1f,
        animationSpec = infiniteRepeatable(tween(4200, easing = LinearEasing)),
        label = "scan",
    )

    Box(Modifier.fillMaxSize().background(Night)) {
        Canvas(Modifier.fillMaxSize()) {
            drawCircle(
                brush = Brush.radialGradient(
                    colors = listOf(Cyan.copy(alpha = glow * 0.28f), Color.Transparent),
                    center = Offset(size.width * 0.5f, size.height * 0.42f),
                    radius = size.minDimension * 0.72f,
                ),
                radius = size.minDimension * 0.72f,
                center = Offset(size.width * 0.5f, size.height * 0.42f),
            )
            val frame = 18.dp.toPx()
            drawRect(
                color = Cyan.copy(alpha = 0.22f),
                topLeft = Offset(frame, frame * 3.2f),
                size = Size(size.width - frame * 2, size.height - frame * 6.4f),
                style = Stroke(width = 1.5f),
            )
            val hole = 7.dp.toPx()
            val gap = 28.dp.toPx()
            var hy = frame * 4.2f
            while (hy < size.height - frame * 4.2f) {
                drawCircle(Color.Black, hole, Offset(frame * 0.55f, hy))
                drawCircle(Cyan.copy(alpha = 0.35f), hole, Offset(frame * 0.55f, hy), style = Stroke(1f))
                drawCircle(Color.Black, hole, Offset(size.width - frame * 0.55f, hy))
                drawCircle(Cyan.copy(alpha = 0.35f), hole, Offset(size.width - frame * 0.55f, hy), style = Stroke(1f))
                hy += gap
            }
            val y = size.height * scan
            drawLine(
                color = Cyan.copy(alpha = 0.22f),
                start = Offset(0f, y),
                end = Offset(size.width, y),
                strokeWidth = 2f,
            )
        }
        Box(
            Modifier
                .align(Alignment.TopCenter)
                .fillMaxWidth()
                .height(54.dp)
                .background(Color.Black),
        )
        Box(
            Modifier
                .align(Alignment.BottomCenter)
                .fillMaxWidth()
                .height(54.dp)
                .background(Color.Black),
        )
        Column(
            Modifier
                .fillMaxSize()
                .windowInsetsPadding(
                    WindowInsets.ime.union(WindowInsets.navigationBars).only(WindowInsetsSides.Bottom),
                )
                .padding(horizontal = 28.dp)
                .padding(top = 72.dp, bottom = 72.dp),
        ) {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                Text("合拍实验室", color = Cyan, fontFamily = FontFamily.Monospace, fontSize = 12.sp)
                Text(
                    "${step + 1} / 4",
                    color = Dim,
                    fontFamily = FontFamily.Monospace,
                    fontSize = 12.sp,
                )
            }
            var viewportPx by remember { mutableIntStateOf(0) }
            val minHeight = with(LocalDensity.current) { viewportPx.toDp() }
            Box(
                Modifier
                    .weight(1f)
                    .fillMaxWidth()
                    .onSizeChanged { viewportPx = it.height },
            ) {
            Column(
                Modifier
                    .fillMaxWidth()
                    .verticalScroll(rememberScrollState())
                    .heightIn(min = minHeight),
                verticalArrangement = Arrangement.Center,
            ) {
            AnimatedContent(
                targetState = step,
                modifier = Modifier.fillMaxWidth(),
                transitionSpec = { fadeIn(tween(420)) togetherWith fadeOut(tween(220)) },
                label = "scene",
            ) { current ->
                if (current < scenes.size) {
                    val scene = scenes[current]
                    Column(verticalArrangement = Arrangement.spacedBy(14.dp)) {
                        Text(scene.kicker, color = Cyan, fontFamily = FontFamily.Monospace, fontSize = 13.sp)
                        Text(scene.title, color = Color.White, fontSize = 36.sp, fontWeight = FontWeight.SemiBold, lineHeight = 42.sp)
                        Text(scene.line, color = Mist, fontSize = 16.sp, lineHeight = 24.sp)
                    }
                } else {
                    JourneyGate(
                        nickname = nickname,
                        onNickname = { nickname = it },
                        ageText = ageText,
                        onAge = { ageText = it.filter { ch -> ch.isDigit() }.take(2) },
                        gender = gender,
                        onGender = { gender = it },
                        agreed = agreed,
                        onAgree = { agreed = it },
                        onOpenLegal = { doc ->
                            context.startActivity(
                                Intent(Intent.ACTION_VIEW, Uri.parse(Product.legalPage(Product.DEFAULT_BASE_URL, doc))),
                            )
                        },
                    )
                }
            }
            }
            }
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(
                    "进入 AI，陪伴你的旅程",
                    color = Dim,
                    fontFamily = FontFamily.Monospace,
                    fontSize = 12.sp,
                )
                val message = error ?: hint
                if (!message.isNullOrBlank()) {
                    Text(message, color = Color(0xFFFFB4B4), fontSize = 13.sp)
                }
                Button(
                    onClick = {
                        if (step < scenes.size) {
                            hint = null
                            step += 1
                            return@Button
                        }
                        val age = ageText.toIntOrNull()
                        when {
                            nickname.isBlank() -> hint = "先写下怎么称呼你"
                            age == null || age !in 18..100 -> hint = "年龄需要在 18 到 100 之间"
                            !agreed -> hint = "请先同意服务协议和隐私政策"
                            else -> {
                                hint = null
                                onDone(nickname.trim(), gender, age)
                            }
                        }
                    },
                    enabled = !busy,
                    modifier = Modifier.fillMaxWidth().height(52.dp),
                    shape = RoundedCornerShape(4.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = Cyan, contentColor = Night),
                ) {
                    Text(Product.introButtonLabel(step >= scenes.size, busy), fontWeight = FontWeight.SemiBold)
                }
            }
        }
    }
}

@Composable
private fun JourneyGate(
    nickname: String,
    onNickname: (String) -> Unit,
    ageText: String,
    onAge: (String) -> Unit,
    gender: String,
    onGender: (String) -> Unit,
    agreed: Boolean,
    onAgree: (Boolean) -> Unit,
    onOpenLegal: (String) -> Unit,
) {
    val fieldColors = OutlinedTextFieldDefaults.colors(
        focusedTextColor = Color.White,
        unfocusedTextColor = Color.White,
        focusedBorderColor = Cyan,
        unfocusedBorderColor = Color(0xFF2C3644),
        focusedLabelColor = Cyan,
        unfocusedLabelColor = Dim,
        cursorColor = Cyan,
    )
    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Text("04", color = Cyan, fontFamily = FontFamily.Monospace, fontSize = 13.sp)
        Text("你的旅程", color = Color.White, fontSize = 36.sp, fontWeight = FontWeight.SemiBold)
        OutlinedTextField(nickname, onNickname, label = { Text("怎么称呼你") }, modifier = Modifier.fillMaxWidth(), colors = fieldColors)
        OutlinedTextField(ageText, onAge, label = { Text("年龄") }, modifier = Modifier.fillMaxWidth(), colors = fieldColors)
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            listOf("male" to "男", "female" to "女").forEach { (value, label) ->
                FilterChip(
                    selected = gender == value,
                    onClick = { onGender(value) },
                    label = { Text(label) },
                    colors = FilterChipDefaults.filterChipColors(
                        selectedContainerColor = Cyan,
                        selectedLabelColor = Night,
                        labelColor = Mist,
                    ),
                    border = FilterChipDefaults.filterChipBorder(enabled = true, selected = gender == value, borderColor = Color(0xFF2C3644)),
                )
            }
        }
        Row(verticalAlignment = Alignment.CenterVertically) {
            FilterChip(
                selected = agreed,
                onClick = { onAgree(!agreed) },
                label = { Text(if (agreed) "已同意协议" else "同意协议") },
                colors = FilterChipDefaults.filterChipColors(
                    selectedContainerColor = Cyan.copy(alpha = 0.2f),
                    selectedLabelColor = Cyan,
                    labelColor = Mist,
                ),
            )
            TextButton(onClick = { onOpenLegal("terms") }) { Text("服务协议", color = Cyan) }
            TextButton(onClick = { onOpenLegal("privacy") }) { Text("隐私政策", color = Cyan) }
        }
        Spacer(Modifier.height(0.dp))
    }
}
