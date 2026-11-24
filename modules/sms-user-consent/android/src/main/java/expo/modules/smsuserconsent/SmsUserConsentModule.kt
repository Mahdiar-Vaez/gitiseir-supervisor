package expo.modules.smsuserconsent

import android.annotation.SuppressLint
import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.os.Build
import androidx.core.os.bundleOf
import com.google.android.gms.auth.api.phone.SmsRetriever
import com.google.android.gms.common.api.CommonStatusCodes
import com.google.android.gms.common.api.Status
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

private const val SMS_CONSENT_REQUEST = 29481

/**
 * Expo native module wrapping Android's Google Play Services SMS User Consent API.
 * Presents a one-tap system permission prompt to read a single incoming OTP SMS
 * without requiring READ_SMS permission or hash suffixes in SMS templates.
 */
class SmsUserConsentModule : Module() {
  private var smsReceiver: BroadcastReceiver? = null
  private var isReceiverRegistered = false

  override fun definition() = ModuleDefinition {
    Name("SmsUserConsent")

    Events("onSmsReceived", "onSmsError")

    AsyncFunction("startSmsConsent") { senderPhoneNumber: String?, promise: Promise ->
      val context = appContext.reactContext
      if (context == null) {
        promise.reject(
          "ERR_REACT_CONTEXT_UNAVAILABLE",
          "Android context is unavailable",
          null
        )
        return@AsyncFunction
      }

      unregisterReceiverSafely()

      val normalizedSender = senderPhoneNumber?.takeIf { it.isNotBlank() }
      SmsRetriever.getClient(context)
        .startSmsUserConsent(normalizedSender)
        .addOnSuccessListener {
          try {
            registerReceiverSafely(context)
            promise.resolve(true)
          } catch (e: Exception) {
            unregisterReceiverSafely()
            promise.reject(
              "ERR_SMS_RECEIVER_REGISTRATION",
              e.message ?: "Failed to register SMS consent receiver",
              e
            )
          }
        }
        .addOnFailureListener { e ->
          promise.reject(
            "ERR_SMS_CONSENT_UNAVAILABLE",
            e.message ?: "SMS User Consent is unavailable on this device",
            e
          )
        }
    }

    AsyncFunction("stopSmsConsent") {
      unregisterReceiverSafely()
      return@AsyncFunction true
    }

    OnActivityResult { _, payload ->
      if (payload.requestCode != SMS_CONSENT_REQUEST) {
        return@OnActivityResult
      }

      unregisterReceiverSafely()

      if (payload.resultCode == Activity.RESULT_OK && payload.data != null) {
        val message = payload.data.getStringExtra(SmsRetriever.EXTRA_SMS_MESSAGE)
        if (!message.isNullOrEmpty()) {
          sendEvent("onSmsReceived", bundleOf("message" to message))
        }
      } else {
        sendEvent(
          "onSmsError",
          bundleOf(
            "code" to "USER_CANCELED",
            "message" to "SMS consent prompt was dismissed"
          )
        )
      }
    }

    OnDestroy {
      unregisterReceiverSafely()
    }
  }

  private fun registerReceiverSafely(context: Context) {
    val receiver = object : BroadcastReceiver() {
      override fun onReceive(ctx: Context?, intent: Intent?) {
        if (intent == null || SmsRetriever.SMS_RETRIEVED_ACTION != intent.action) {
          return
        }

        val extras = intent.extras ?: return
        val status = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
          extras.getParcelable(SmsRetriever.EXTRA_STATUS, Status::class.java)
        } else {
          @Suppress("DEPRECATION")
          extras.getParcelable(SmsRetriever.EXTRA_STATUS)
        } ?: return

        when (status.statusCode) {
          CommonStatusCodes.SUCCESS -> {
            val consentIntent = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
              extras.getParcelable(SmsRetriever.EXTRA_CONSENT_INTENT, Intent::class.java)
            } else {
              @Suppress("DEPRECATION")
              extras.getParcelable(SmsRetriever.EXTRA_CONSENT_INTENT)
            }

            val activity = appContext.currentActivity
            val packageManager = context.packageManager
            if (
              consentIntent != null &&
              activity != null &&
              consentIntent.resolveActivity(packageManager) != null
            ) {
              try {
                activity.startActivityForResult(consentIntent, SMS_CONSENT_REQUEST)
              } catch (e: ActivityNotFoundException) {
                unregisterReceiverSafely()
                sendEvent(
                  "onSmsError",
                  bundleOf(
                    "code" to "ACTIVITY_NOT_FOUND",
                    "message" to (e.message ?: "Unable to launch SMS consent UI")
                  )
                )
              }
            }
          }

          CommonStatusCodes.TIMEOUT -> {
            unregisterReceiverSafely()
            sendEvent(
              "onSmsError",
              bundleOf(
                "code" to "TIMEOUT",
                "message" to "SMS consent listener timed out"
              )
            )
          }
        }
      }
    }

    val intentFilter = IntentFilter(SmsRetriever.SMS_RETRIEVED_ACTION)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      context.registerReceiver(
        receiver,
        intentFilter,
        SmsRetriever.SEND_PERMISSION,
        null,
        Context.RECEIVER_EXPORTED
      )
    } else {
      @SuppressLint("UnspecifiedRegisterReceiverFlag")
      context.registerReceiver(
        receiver,
        intentFilter,
        SmsRetriever.SEND_PERMISSION,
        null
      )
    }

    smsReceiver = receiver
    isReceiverRegistered = true
  }

  private fun unregisterReceiverSafely() {
    val context = appContext.reactContext ?: return
    val receiver = smsReceiver ?: return
    if (isReceiverRegistered) {
      try {
        context.unregisterReceiver(receiver)
      } catch (_: IllegalArgumentException) {
        // Receiver already unregistered
      }
      isReceiverRegistered = false
    }
    smsReceiver = null
  }
}
