package app.harmonix.android.ui

import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.Button
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.compose.foundation.layout.size
import app.harmonix.android.HarmonixViewModel
import app.harmonix.core.Product
import coil.compose.AsyncImage

@Composable
fun AiPage(model: HarmonixViewModel) {
    Column(Modifier.fillMaxSize()) {
        LazyRow(
            Modifier.padding(horizontal = 12.dp, vertical = 8.dp),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            items(Product.AiMode.entries.toList()) { mode ->
                FilterChip(
                    selected = model.aiMode == mode,
                    onClick = { model.selectAiMode(mode) },
                    label = { Text(Product.aiModeLabel(mode, model.me?.gender)) },
                )
            }
        }
        when (model.aiMode) {
            Product.AiMode.Archive -> ArchivePane(model)
            Product.AiMode.Companion -> CompanionPane(model)
            Product.AiMode.Plan -> PlanPane(model)
            Product.AiMode.Ideal -> IdealPane(model)
        }
    }
}

@Composable
private fun ArchivePane(model: HarmonixViewModel) {
    val gate = Product.extractAffordance(model.canExtract, model.archiveCovered.size)
    Column(Modifier.fillMaxSize()) {
        Text(
            Product.topicLine(model.archiveCovered),
            modifier = Modifier.padding(horizontal = 16.dp),
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
        if (gate.tappable) {
            TextButton(onClick = model::extractProfile, enabled = !model.busy, modifier = Modifier.padding(horizontal = 8.dp)) {
                Text(gate.label)
            }
        } else {
            Text(gate.label, modifier = Modifier.padding(horizontal = 16.dp, vertical = 8.dp), color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
        Text(Product.PRIVACY_LINE, modifier = Modifier.padding(horizontal = 16.dp), style = MaterialTheme.typography.labelLarge, color = MaterialTheme.colorScheme.onSurfaceVariant)
        Nudges(model)
        ChatList(model.archiveMessages, Modifier.weight(1f).padding(horizontal = 12.dp))
        VoiceRow(model)
        Composer(
            value = model.draft,
            onValue = { model.draft = it },
            onSend = model::sendComposer,
            busy = model.busy,
            placeholder = "说说你的关系期待",
            listening = model.listening,
            onMic = micAction(model),
        )
    }
}

@Composable
private fun CompanionPane(model: HarmonixViewModel) {
    Column(Modifier.fillMaxSize()) {
        Text(Product.PRIVACY_LINE, modifier = Modifier.padding(horizontal = 16.dp, vertical = 4.dp), color = MaterialTheme.colorScheme.onSurfaceVariant)
        ChatList(model.companionMessages, Modifier.weight(1f).padding(horizontal = 12.dp))
        VoiceRow(model)
        Composer(
            value = model.draft,
            onValue = { model.draft = it },
            onSend = model::sendComposer,
            busy = model.busy,
            placeholder = "想说的话",
            listening = model.listening,
            onMic = micAction(model),
        )
    }
}

@Composable
private fun Nudges(model: HarmonixViewModel) {
    val prompts = Product.nudgePrompts(model.archiveCovered)
    if (prompts.isEmpty()) return
    Row(Modifier.padding(horizontal = 12.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        prompts.forEach { prompt ->
            TextButton(onClick = { model.applyNudge(prompt) }) { Text(prompt) }
        }
    }
}

@Composable
private fun VoiceRow(model: HarmonixViewModel) {
    Row(Modifier.padding(horizontal = 12.dp), horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
        FilterChip(model.voiceKind == Product.VoiceKind.Companion, { model.selectVoiceKind(Product.VoiceKind.Companion) }, label = { Text("陪聊") })
        FilterChip(model.voiceKind == Product.VoiceKind.Listening, { model.selectVoiceKind(Product.VoiceKind.Listening) }, label = { Text("倾听") })
        if (model.voiceKind == Product.VoiceKind.Listening) {
            TextButton(onClick = { model.finishListening() }, enabled = !model.busy) { Text("我说完了") }
        }
    }
}

@Composable
private fun micAction(model: HarmonixViewModel): () -> Unit {
    val permission = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        if (granted) model.startMic() else model.errorMessage = "需要麦克风权限才能听你说话"
    }
    return {
        if (model.listening) {
            model.stopMic()
        } else {
            permission.launch(android.Manifest.permission.RECORD_AUDIO)
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun IdealPane(model: HarmonixViewModel) {
    val profile = model.ideal
    val copy = Product.partnerCopy(model.me?.gender)
    val context = LocalContext.current
    val picker = rememberLauncherForActivityResult(ActivityResultContracts.GetContent()) { uri ->
        if (uri == null) return@rememberLauncherForActivityResult
        val mime = context.contentResolver.getType(uri) ?: "image/jpeg"
        val bytes = context.contentResolver.openInputStream(uri)?.use { it.readBytes() } ?: return@rememberLauncherForActivityResult
        val name = uri.lastPathSegment ?: "ideal.jpg"
        model.uploadIdealPhoto(name, mime, bytes)
    }
    Column(Modifier.fillMaxSize().padding(horizontal = 16.dp)) {
        Text(copy.pageTitle, style = MaterialTheme.typography.titleLarge)
        Text("人设来自你的理想对象画像。照片只是虚拟形象。", color = MaterialTheme.colorScheme.onSurfaceVariant)
        if (profile == null) {
            Text(if (model.busy) "正在读取画像…" else "还没有档案")
            return
        }
        val line = profile.portraitLine.ifBlank { if (profile.hasPortrait) "" else Product.PORTRAIT_MISSING }
        if (line.isNotBlank()) {
            Text(line, modifier = Modifier.padding(top = 8.dp))
        }
        if (!profile.ready) {
            OutlinedTextField(
                model.idealDescription,
                { model.idealDescription = it },
                modifier = Modifier.fillMaxWidth().padding(top = 12.dp),
                label = { Text("一句描述") },
                minLines = 2,
            )
            Button(
                onClick = model::startIdeal,
                enabled = profile.hasPortrait && !model.busy,
                modifier = Modifier.padding(top = 12.dp),
            ) { Text("开始互动") }
            if (!profile.hasPortrait) {
                TextButton(onClick = { model.selectAiMode(Product.AiMode.Archive) }) { Text("去完善档案") }
            }
            return
        }
        Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.padding(top = 12.dp)) {
            val photo = profile.photoUrl
            if (photo != null) {
                AsyncImage(
                    model = photo,
                    contentDescription = "虚拟形象",
                    modifier = Modifier.size(56.dp).clip(CircleShape),
                    contentScale = ContentScale.Crop,
                )
            }
            Column(Modifier.weight(1f).padding(horizontal = 12.dp)) {
                Text(profile.personalityText.ifBlank { profile.tags.joinToString("、") }.ifBlank { "可以开始说话了" })
            }
            TextButton(onClick = { model.idealEditing = true }) { Text("调整") }
        }
        ChatList(model.idealMessages, Modifier.weight(1f).padding(top = 8.dp))
        Composer(
            value = model.draft,
            onValue = { model.draft = it },
            onSend = model::sendIdeal,
            busy = model.busy,
            placeholder = "和${copy.noun}说一句",
        )
    }
    if (model.idealEditing && profile != null) {
        ModalBottomSheet(onDismissRequest = { model.idealEditing = false }) {
            Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("调整档案")
                OutlinedTextField(model.idealDescription, { model.idealDescription = it }, label = { Text("描述") }, modifier = Modifier.fillMaxWidth())
                OutlinedTextField(model.idealPersonality, { model.idealPersonality = it }, label = { Text("性格") }, modifier = Modifier.fillMaxWidth())
                TextButton(onClick = { picker.launch("image/*") }) { Text(if (profile.photoUrl == null) "上传形象照片" else "更换形象照片") }
                if (profile.photoUrl != null) {
                    TextButton(onClick = model::clearIdealPhoto) { Text("移除照片") }
                }
                Button(onClick = model::saveIdealEdits, enabled = !model.busy) { Text("保存") }
            }
        }
    }
}

@Composable
private fun PlanPane(model: HarmonixViewModel) {
    val plan = model.plan
    var guideOpen by rememberSaveable { mutableStateOf(true) }
    Column(Modifier.fillMaxSize().padding(horizontal = 16.dp)) {
        Text(Product.planPageTitle(), style = MaterialTheme.typography.titleLarge)
        if (plan == null) {
            Text(if (model.busy) "正在准备计划…" else "还没有计划")
            return
        }
        if (plan.progressTotal > 0) {
            Text("进度 ${plan.progressDone}/${plan.progressTotal}", modifier = Modifier.padding(top = 4.dp))
            LinearProgressIndicator(
                progress = { plan.progressDone / plan.progressTotal.toFloat() },
                modifier = Modifier.fillMaxWidth().padding(vertical = 8.dp),
            )
        }
        if (guideOpen && (plan.rationale != null || plan.howTo != null || plan.outcomes.isNotEmpty())) {
            plan.rationale?.let { Text("为何是这份计划\n$it", modifier = Modifier.padding(top = 8.dp)) }
            plan.howTo?.let { Text("怎么执行\n$it", modifier = Modifier.padding(top = 8.dp)) }
            if (plan.outcomes.isNotEmpty()) {
                Text("完成后\n${plan.outcomes.joinToString("\n") { "· $it" }}", modifier = Modifier.padding(top = 8.dp))
            }
            TextButton(onClick = { guideOpen = false }) { Text("知道了") }
        } else if (!guideOpen) {
            TextButton(onClick = { guideOpen = true }) { Text("查看计划说明") }
        }
        plan.dailyBrief?.let { Text(it, modifier = Modifier.padding(top = 8.dp)) }
        plan.planItems.forEach { Text("· $it", modifier = Modifier.padding(top = 4.dp)) }
        val tasks = plan.todayTasks.ifEmpty { plan.tasks }
        tasks.forEach { task ->
            Column(Modifier.padding(top = 10.dp)) {
                Text(task.title)
                task.detail?.let { Text(it, color = MaterialTheme.colorScheme.onSurfaceVariant) }
                if (plan.phase == "coaching") {
                    Row {
                        TextButton(onClick = { model.updateTask(task.id, "done") }) { Text("完成") }
                        TextButton(onClick = { model.updateTask(task.id, "partial") }) { Text("部分") }
                        TextButton(onClick = { model.updateTask(task.id, "blocked") }) { Text("卡住了") }
                    }
                }
            }
        }
        when {
            plan.phase == "discover" && plan.planItems.isEmpty() ->
                Button(onClick = model::draftPlan, enabled = !model.busy, modifier = Modifier.padding(top = 12.dp)) { Text("生成预览") }
            plan.phase != "coaching" ->
                Button(onClick = model::confirmPlan, enabled = !model.busy, modifier = Modifier.padding(top = 12.dp)) { Text("确认这份计划") }
        }
        if (plan.phase == "coaching") {
            ChatList(model.planMessages, Modifier.weight(1f).padding(top = 8.dp))
            Composer(model.planDraft, { model.planDraft = it }, model::sendPlan, model.busy, "跟教练说一句")
        }
    }
}
