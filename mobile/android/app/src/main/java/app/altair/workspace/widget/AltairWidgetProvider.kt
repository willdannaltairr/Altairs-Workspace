package app.altair.workspace.widget

import android.content.Context
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.glance.Button
import androidx.glance.GlanceId
import androidx.glance.GlanceModifier
import androidx.glance.action.ActionParameters
import androidx.glance.action.actionParametersOf
import androidx.glance.action.actionStartActivity
import androidx.glance.action.clickable
import androidx.glance.appwidget.GlanceAppWidget
import androidx.glance.appwidget.GlanceAppWidgetReceiver
import androidx.glance.appwidget.SizeMode
import androidx.glance.appwidget.provideContent
import androidx.glance.appwidget.action.ActionCallback
import androidx.glance.appwidget.action.actionRunCallback
import androidx.glance.appwidget.updateAll
import androidx.glance.background
import androidx.glance.layout.Column
import androidx.glance.layout.Spacer
import androidx.glance.layout.fillMaxSize
import androidx.glance.layout.height
import androidx.glance.layout.padding
import androidx.glance.text.FontWeight
import androidx.glance.text.Text
import androidx.glance.text.TextStyle
import androidx.glance.unit.ColorProvider
import app.altair.workspace.BuildConfig
import app.altair.workspace.MainActivity
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

/**
 * Widget home screen Altair (Fase 8, Jetpack Glance).
 * Menampilkan ringkasan hari ini dari endpoint widget bertoken aplikasi
 * (/api/widget/today) dengan tombol centang habit pertama yang belum
 * selesai (/api/widget/toggle-habit). Ketuk widget membuka aplikasi.
 */
class AltairWidgetProvider : GlanceAppWidgetReceiver() {
    override val glanceAppWidget: GlanceAppWidget = AltairGlanceWidget()
}

private data class WidgetData(
    val date: String,
    val habitsDone: Int,
    val habitsTotal: Int,
    val tasksOpen: Int,
    val nextTask: String?,
    val pendingHabitId: String?,
    val pendingHabitName: String?,
)

private suspend fun fetchToday(): WidgetData? = withContext(Dispatchers.IO) {
    if (BuildConfig.WIDGET_TOKEN.isBlank()) return@withContext null
    val url = URL("${BuildConfig.ALTAIR_APP_URL.trimEnd('/')}/api/widget/today?token=${BuildConfig.WIDGET_TOKEN}")
    val connection = url.openConnection() as HttpURLConnection
    connection.connectTimeout = 8000
    connection.readTimeout = 8000
    try {
        if (connection.responseCode != 200) return@withContext null
        val json = JSONObject(connection.inputStream.bufferedReader().use { it.readText() })
        val pending = json.optJSONArray("pendingHabits")
        val first = pending?.optJSONObject(0)
        WidgetData(
            date = json.optString("date"),
            habitsDone = json.optInt("habitsDone"),
            habitsTotal = json.optInt("habitsTotal"),
            tasksOpen = json.optInt("tasksOpen"),
            nextTask = json.optString("nextTask").ifBlank { null },
            pendingHabitId = first?.optString("id"),
            pendingHabitName = first?.optString("name"),
        )
    } catch (e: Exception) {
        null
    } finally {
        connection.disconnect()
    }
}

private suspend fun toggleHabit(habitId: String) {
    withContext(Dispatchers.IO) {
        try {
            val url = URL("${BuildConfig.ALTAIR_APP_URL.trimEnd('/')}/api/widget/toggle-habit")
            val connection = url.openConnection() as HttpURLConnection
            connection.requestMethod = "POST"
            connection.doOutput = true
            connection.setRequestProperty("Content-Type", "application/json")
            connection.connectTimeout = 8000
            connection.readTimeout = 8000
            val body = JSONObject()
                .put("token", BuildConfig.WIDGET_TOKEN)
                .put("habitId", habitId)
                .toString()
            connection.outputStream.use { it.write(body.toByteArray(Charsets.UTF_8)) }
            connection.responseCode
            connection.disconnect()
        } catch (e: Exception) {
            // Widget tetap tampil apa adanya; buka aplikasi untuk detailnya.
        }
    }
}

class ToggleHabitCallback : ActionCallback {
    companion object {
        val HabitIdKey = ActionParameters.Key<String>("habit_id")
    }

    override suspend fun onAction(context: Context, glanceId: GlanceId, parameters: ActionParameters) {
        val habitId = parameters[HabitIdKey] ?: return
        toggleHabit(habitId)
        AltairGlanceWidget().updateAll(context)
    }
}

class AltairGlanceWidget : GlanceAppWidget() {
    override val sizeMode: SizeMode = SizeMode.Single

    override suspend fun provideGlance(context: Context, id: GlanceId) {
        val data = fetchToday()
        provideContent {
            WidgetContent(data)
        }
    }

    @Composable
    private fun WidgetContent(data: WidgetData?) {
        val fg = ColorProvider(Color(0xFFF2EFE9))
        val muted = ColorProvider(Color(0xFFA8A29A))
        Column(
            modifier = GlanceModifier
                .fillMaxSize()
                .background(ColorProvider(Color(0xFF121214)))
                .padding(12.dp)
                .clickable(actionStartActivity<MainActivity>()),
        ) {
            if (data == null) {
                Text("Altair", style = TextStyle(color = fg, fontWeight = FontWeight.Bold, fontSize = 14.sp))
                Spacer(GlanceModifier.height(4.dp))
                Text("Buka aplikasi untuk ringkasan hari ini", style = TextStyle(color = muted, fontSize = 12.sp))
            } else {
                Text("Altair · ${data.date}", style = TextStyle(color = fg, fontWeight = FontWeight.Bold, fontSize = 14.sp))
                Spacer(GlanceModifier.height(4.dp))
                Text(
                    "Habit ${data.habitsDone}/${data.habitsTotal} · Task terbuka ${data.tasksOpen}",
                    style = TextStyle(color = muted, fontSize = 12.sp),
                )
                Spacer(GlanceModifier.height(2.dp))
                Text(
                    data.nextTask?.let { "Berikutnya: $it" } ?: "Tidak ada task terjadwal",
                    style = TextStyle(color = muted, fontSize = 12.sp),
                    maxLines = 1,
                )
                Spacer(GlanceModifier.height(8.dp))
                val pendingId = data.pendingHabitId
                val pendingName = data.pendingHabitName
                if (pendingId != null && pendingName != null) {
                    Button(
                        text = "✓ $pendingName",
                        onClick = actionRunCallback<ToggleHabitCallback>(
                            actionParametersOf(ToggleHabitCallback.HabitIdKey to pendingId),
                        ),
                    )
                } else {
                    Text("Semua habit selesai ✓", style = TextStyle(color = muted, fontSize = 12.sp))
                }
            }
        }
    }
}
