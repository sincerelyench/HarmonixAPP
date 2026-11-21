package app.harmonix.android.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.SecondaryTabRow
import androidx.compose.material3.Tab
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import app.harmonix.android.HarmonixViewModel
import app.harmonix.core.InterestRow
import app.harmonix.core.MatchRow
import app.harmonix.core.Product

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun MatchesPage(model: HarmonixViewModel) {
    val tabs = listOf("合拍候选", "已表达", "收到的心动")
    var feedbackFor by remember { mutableStateOf<Int?>(null) }
    var feedbackText by remember { mutableStateOf("") }
    var unlockFor by remember { mutableStateOf<MatchRow?>(null) }
    var planDialog by remember { mutableStateOf(false) }
    Column(Modifier.fillMaxSize()) {
        BillingLine(model) { planDialog = true }
        SecondaryTabRow(selectedTabIndex = model.matchTab) {
            tabs.forEachIndexed { index, label ->
                Tab(selected = model.matchTab == index, onClick = { model.matchTab = index }, text = { Text(label) })
            }
        }
        when (model.matchTab) {
            0 -> LazyColumn(Modifier.fillMaxSize()) {
                items(model.candidates, key = { it.id }) { row ->
                    CandidateRow(row, model, onFeedback = {
                        feedbackFor = row.id
                        feedbackText = ""
                    }, onUnlock = { unlockFor = row })
                }
                if (model.candidates.isEmpty()) item { EmptyLine("暂时没有新的合拍候选") }
            }
            1 -> LazyColumn(Modifier.fillMaxSize()) {
                items(model.expressed, key = { it.matchId }) { row ->
                    InterestRowView(row, model, incoming = false)
                }
                if (model.expressed.isEmpty()) item { EmptyLine("还没有表达过感兴趣") }
            }
            else -> LazyColumn(Modifier.fillMaxSize()) {
                items(model.received, key = { it.matchId }) { row ->
                    InterestRowView(row, model, incoming = true)
                }
                if (model.received.isEmpty()) item { EmptyLine("还没有收到心动") }
            }
        }
    }
    if (feedbackFor != null) {
        AlertDialog(
            onDismissRequest = { feedbackFor = null },
            title = { Text("不合适，告诉助手") },
            text = {
                OutlinedTextField(feedbackText, { feedbackText = it }, label = { Text("一句原因") })
            },
            confirmButton = {
                TextButton(onClick = {
                    val id = feedbackFor ?: return@TextButton
                    if (feedbackText.isNotBlank()) model.submitFeedback(id, feedbackText.trim())
                    feedbackFor = null
                }) { Text("提交") }
            },
            dismissButton = { TextButton(onClick = { feedbackFor = null }) { Text("取消") } },
        )
    }
    unlockFor?.let { row ->
        AlertDialog(
            onDismissRequest = { unlockFor = null },
            title = { Text("演示解锁照片") },
            text = { Text("¥${model.billing?.perActionYuan?.toInt() ?: 10} / 次。这是演示支付，不是微信支付。保障包或永久会员生效时不再按次收费。") },
            confirmButton = {
                TextButton(onClick = {
                    model.unlock(row.candidateUserId)
                    unlockFor = null
                }) { Text("确认演示支付") }
            },
            dismissButton = { TextButton(onClick = { unlockFor = null }) { Text("取消") } },
        )
    }
    if (planDialog) {
        AlertDialog(
            onDismissRequest = { planDialog = false },
            title = { Text("合拍套餐") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("三年保障 ¥2000：覆盖看照片与加对象，退款是承诺、待人工，不会自动打款。")
                    Button(onClick = { model.buyPlan("guarantee_3y"); planDialog = false }) { Text("演示购买三年保障") }
                    Text("永久会员 ¥500：长期覆盖，没有退款承诺。")
                    Button(onClick = { model.buyPlan("lifetime"); planDialog = false }) { Text("演示购买永久会员") }
                }
            },
            confirmButton = { TextButton(onClick = { planDialog = false }) { Text("关闭") } },
        )
    }
}

@Composable
private fun BillingLine(model: HarmonixViewModel, onPlans: () -> Unit) {
    val billing = model.billing
    Row(
        Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 8.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
    ) {
        Text(
            when {
                billing == null -> "套餐"
                billing.hasCoverage -> billing.planTitle ?: "已开通"
                else -> "未开通 · ${billing.paymentLabel}"
            },
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
        TextButton(onClick = onPlans) { Text("套餐") }
    }
}

@Composable
private fun CandidateRow(row: MatchRow, model: HarmonixViewModel, onFeedback: () -> Unit, onUnlock: () -> Unit) {
    Column(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 12.dp)) {
        Text(personLine(row.nickname, row.age, row.location))
        Text(scoreLine(row.score), color = MaterialTheme.colorScheme.onSurfaceVariant)
        row.reason?.let { Text(it, maxLines = 2) }
        Row {
            TextButton(onClick = { model.confirmInterest(row.id) }, enabled = !model.busy) { Text("确认感兴趣") }
            TextButton(onClick = onFeedback) { Text("不合适") }
            if (!row.photoUnlocked) TextButton(onClick = onUnlock) { Text("解锁照片") }
        }
        HorizontalDivider()
    }
}

@Composable
private fun InterestRowView(row: InterestRow, model: HarmonixViewModel, incoming: Boolean) {
    Column(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 12.dp)) {
        Text(personLine(row.nickname, null, row.location))
        Text(Product.statusLabel(row.status), color = MaterialTheme.colorScheme.onSurfaceVariant)
        row.reason?.let { Text(it, maxLines = 2) }
        Row {
            if (incoming && row.status == "pending") {
                TextButton(onClick = { model.confirmInterest(row.matchId) }) { Text("也感兴趣") }
                TextButton(onClick = { model.declineInterest(row.matchId) }) { Text("婉拒") }
            }
            if (row.status == "mutual") {
                TextButton(onClick = { model.enterHeartbeat(row.matchId) }) { Text("确认心动") }
            }
            if (row.status == "heartbeat") {
                TextButton(onClick = { model.selectTab(Product.MainTab.Heartbeat) }) { Text("去心动") }
            }
        }
        HorizontalDivider()
    }
}

@Composable
private fun EmptyLine(text: String) {
    Text(text, modifier = Modifier.padding(24.dp), color = MaterialTheme.colorScheme.onSurfaceVariant)
}

@Composable
fun HeartbeatPage(model: HarmonixViewModel) {
    val peer = model.peer
    if (peer == null) {
        Column(Modifier.fillMaxSize().padding(24.dp)) {
            Text("心动", style = MaterialTheme.typography.titleLarge)
            Text("还没有心动对象。双方确认到心动之后，这里只保留一位。", modifier = Modifier.padding(top = 8.dp))
        }
        return
    }
    val meId = model.me?.id
    Column(Modifier.fillMaxSize()) {
        Text(peer.nickname ?: "心动对象", modifier = Modifier.padding(16.dp), style = MaterialTheme.typography.titleLarge)
        LazyColumn(Modifier.weight(1f).padding(horizontal = 12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            items(model.heartbeatMessages, key = { it.id }) { msg ->
                val mine = meId != null && msg.senderUserId == meId
                Text(
                    msg.content,
                    modifier = Modifier.fillMaxWidth(),
                    color = if (mine) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurface,
                )
            }
        }
        LazyRowIntents(model)
        Composer(
            model.heartbeatDraft,
            { model.heartbeatDraft = it },
            model::sendHeartbeat,
            model.busy,
            "发给对方",
            listening = model.listening,
            onMic = micAction(model, app.harmonix.android.MicField.Heartbeat),
        )
    }
}

@Composable
private fun LazyRowIntents(model: HarmonixViewModel) {
    val intents = listOf(
        "opening" to "开场",
        "reply" to "回复",
        "repair" to "缓和",
        "check_in" to "问候",
        "date_idea" to "约会",
        "relationship_advice" to "关系",
    )
    androidx.compose.foundation.lazy.LazyRow(
        Modifier.padding(horizontal = 8.dp),
        horizontalArrangement = Arrangement.spacedBy(4.dp),
    ) {
        items(intents) { (intent, label) ->
            TextButton(onClick = { model.suggest(intent) }, enabled = !model.busy) { Text(label) }
        }
    }
}

private fun personLine(nickname: String?, age: Int?, location: String?): String =
    listOfNotNull(nickname ?: "未命名", age?.toString(), location).joinToString(" · ")

private fun scoreLine(score: Double?): String =
    if (score == null) "合拍分待计算" else "合拍 ${(score * 100).toInt()}"
