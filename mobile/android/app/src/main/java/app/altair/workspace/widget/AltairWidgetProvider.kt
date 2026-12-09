package app.altair.workspace.widget

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.widget.RemoteViews
import app.altair.workspace.BuildConfig
import app.altair.workspace.MainActivity
import app.altair.workspace.R
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

/**
 * Widget home screen Altair (Fase 8).
 *
 * Memakai AppWidgetProvider + RemoteViews klasik agar tetap ringkas dan
 * andal dibangun — data diambil dari endpoint widget bertoken aplikasi
 * (/api/widget/today) dan tombolnya mencentang habit pertama yang belum
 * selesai lewat /api/widget/toggle-habit. Sistem memperbarui widget
 * berkala (updatePeriodMillis) dan setelah setiap centang dari widget.
 */
class AltairWidgetProvider : AppWidgetProvider() {

    override fun onUpdate(context: Context, appWidgetManager: AppWidgetManager, appWidgetIds: IntArray) {
        for (appWidgetId in appWidgetIds) {
            updateWidget(context, appWidgetManager, appWidgetId)
        }
    }

    override fun onReceive(context: Context, intent: Intent) {
        super.onReceive(context, intent)
        if (intent.action == ACTION_TOGGLE_HABIT) {
            val habitId = intent.getStringExtra(EXTRA_HABIT_ID) ?: return
            Thread {
                toggleHabit(habitId)
                val manager = AppWidgetManager.getInstance(context)
                val ids = manager.getAppWidgetIds(ComponentName(context, AltairWidgetProvider::class.java))
                for (id in ids) updateWidget(context, manager, id)
            }.start()
        }
    }

    companion object {
        private const val ACTION_TOGGLE_HABIT = "app.altair.workspace.WIDGET_TOGGLE_HABIT"
        private const val EXTRA_HABIT_ID = "habit_id"

        private fun fetchToday(): JSONObject? {
            if (BuildConfig.WIDGET_TOKEN.isBlank()) return null
            val url = URL("${BuildConfig.ALTAIR_APP_URL.trimEnd('/')}/api/widget/today?token=${BuildConfig.WIDGET_TOKEN}")
            val connection = url.openConnection() as HttpURLConnection
            connection.connectTimeout = 8000
            connection.readTimeout = 8000
            return try {
                if (connection.responseCode != 200) return null
                val text = connection.inputStream.bufferedReader().use { it.readText() }
                JSONObject(text)
            } catch (e: Exception) {
                null
            } finally {
                connection.disconnect()
            }
        }

        private fun toggleHabit(habitId: String) {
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

        fun updateWidget(context: Context, manager: AppWidgetManager, appWidgetId: Int) {
            val views = RemoteViews(context.packageName, R.layout.widget_altair)
            val today = fetchToday()

            if (today == null) {
                views.setTextViewText(R.id.widget_title, "Altair")
                views.setTextViewText(R.id.widget_stats, "Buka aplikasi untuk ringkasan hari ini")
                views.setTextViewText(R.id.widget_next, "")
                views.setViewVisibility(R.id.widget_check, android.view.View.GONE)
            } else {
                val date = today.optString("date")
                val done = today.optInt("habitsDone")
                val total = today.optInt("habitsTotal")
                val open = today.optInt("tasksOpen")
                val nextTask = today.optString("nextTask")
                val pending = today.optJSONArray("pendingHabits")

                views.setTextViewText(R.id.widget_title, "Altair · $date")
                views.setTextViewText(R.id.widget_stats, "Habit $done/$total · Task terbuka $open")
                views.setTextViewText(R.id.widget_next, if (nextTask.isNotBlank()) "Berikutnya: $nextTask" else "Tidak ada task terjadwal")

                val firstPending = pending?.optJSONObject(0)
                if (firstPending != null) {
                    val habitId = firstPending.optString("id")
                    val habitName = firstPending.optString("name")
                    views.setTextViewText(R.id.widget_check, "✓ $habitName")
                    views.setViewVisibility(R.id.widget_check, android.view.View.VISIBLE)
                    val toggleIntent = Intent(context, AltairWidgetProvider::class.java).apply {
                        action = ACTION_TOGGLE_HABIT
                        putExtra(EXTRA_HABIT_ID, habitId)
                    }
                    val togglePending = PendingIntent.getBroadcast(
                        context,
                        appWidgetId,
                        toggleIntent,
                        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
                    )
                    views.setOnClickPendingIntent(R.id.widget_check, togglePending)
                } else {
                    views.setTextViewText(R.id.widget_check, "Semua habit selesai ✓")
                    views.setViewVisibility(R.id.widget_check, android.view.View.VISIBLE)
                }
            }

            val openIntent = Intent(context, MainActivity::class.java)
            val openPending = PendingIntent.getActivity(
                context,
                appWidgetId,
                openIntent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
            )
            views.setOnClickPendingIntent(R.id.widget_root, openPending)
            manager.updateAppWidget(appWidgetId, views)
        }
    }
}
