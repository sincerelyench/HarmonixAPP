package app.harmonix.android.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Button
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import app.harmonix.android.HarmonixViewModel
import app.harmonix.core.Product

@Composable
fun ProfilePage(model: HarmonixViewModel) {
    val me = model.me
    Column(
        Modifier
            .fillMaxSize()
            .padding(20.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Text("我的", style = MaterialTheme.typography.headlineMedium)
        Text(me?.nickname ?: "未命名")
        Text(
            listOfNotNull(me?.gender?.let { Product.partnerCopy(it).noun.let { noun -> "在找$noun" } }, me?.age?.let { "${it}岁" }, me?.location)
                .joinToString(" · ")
                .ifBlank { "资料会在介绍完成后写入" },
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
        Text("演示身份", style = MaterialTheme.typography.titleMedium)
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Product.DEMO_CODES.forEach { code ->
                FilterChip(selected = false, onClick = { model.loginDemo(code) }, label = { Text(code) }, enabled = !model.busy)
            }
        }
        OutlinedTextField(
            model.baseUrlDraft,
            { model.baseUrlDraft = it },
            label = { Text("接口地址") },
            modifier = Modifier.fillMaxWidth(),
        )
        Button(onClick = model::saveBaseUrl) { Text("保存地址") }
        Button(onClick = model::logout) { Text("退出") }
    }
}
