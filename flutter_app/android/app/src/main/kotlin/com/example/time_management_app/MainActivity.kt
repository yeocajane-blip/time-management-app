package com.example.time_management_app

import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel

class MainActivity: FlutterActivity() {
    private val CHANNEL = "com.example.time_management_app/notifications"
    
    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, CHANNEL).setMethodCallHandler { call, result ->
            when (call.method) {
                "showNotification" -> {
                    val title = call.argument<String>("title") ?: "Notification"
                    val body = call.argument<String>("body") ?: ""
                    val id = call.argument<Int>("id") ?: 0
                    
                    NotificationService.showNotification(
                        context = this,
                        title = title,
                        body = body,
                        notificationId = id
                    )
                    result.success(null)
                }
                "scheduleNotification" -> {
                    val title = call.argument<String>("title") ?: "Notification"
                    val body = call.argument<String>("body") ?: ""
                    val delayInSeconds = call.argument<Int>("delayInSeconds") ?: 0
                    val id = call.argument<Int>("id") ?: 0
                    
                    NotificationService.scheduleNotification(
                        context = this,
                        title = title,
                        body = body,
                        delayInSeconds = delayInSeconds,
                        notificationId = id
                    )
                    result.success(null)
                }
                else -> result.notImplemented()
            }
        }
    }
}
