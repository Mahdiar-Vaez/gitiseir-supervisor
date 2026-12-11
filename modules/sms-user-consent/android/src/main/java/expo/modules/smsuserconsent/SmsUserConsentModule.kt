package expo.modules.smsuserconsent

import android.annotation.SuppressLint
import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.os.Build
import android.util.Base64
import androidx.core.os.bundleOf
import com.google.android.gms.auth.api.phone.SmsRetriever
import com.google.android.gms.common.api.CommonStatusCodes
import com.google.android.gms.common.api.Status
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.nio.charset.StandardCharsets
import java.security.MessageDigest

private const val SMS_CONSENT_REQUEST = 29481
private const val HASH_TYPE = "SHA-256"
private const val NUM_HASHED_BYTES = 9
private const val NUM_BASE64_CHAR = 11

/**
 * Expo native module supporting both Google Play Services SMS APIs on Android:
 * 1. SMS User Consent API (1-tap system bottom sheet, works with any SMS template).
 * 2. SMS Retriever API (0-tap completely silent autofill when SMS ends with 11-char app hash).
 */
class SmsUserConsentModule : Module() {
  private var smsReceiver: BroadcastReceiver? = null
  private var isReceiverRegistered = false

  override fun definition() = ModuleDefinition {
    Name("SmsUserConsent")

    Events("onSmsReceived", "onSmsError")

    AsyncFunction("getAppSignatures") {
      val context = appContext.reactContext ?: return@AsyncFunction emptyList<String>()
      return@AsyncFunction computeAppSignatures(context)
    }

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

    AsyncFunction("startSmsRetriever") { promise: Promise ->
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

      SmsRetriever.getClient(context)
        .startSmsRetriever()
        .addOnSuccessListener {
          try {
            registerReceiverSafely(context)
            promise.resolve(true)
          } catch (e: Exception) {
            unregisterReceiverSafely()
            promise.reject(
              "ERR_SMS_RECEIVER_REGISTRATION",
              e.message ?: "Failed to register SMS retriever receiver",
              e
            )
          }
        }
        .addOnFailureListener { e ->
          promise.reject(
            "ERR_SMS_RETRIEVER_UNAVAILABLE",
            e.message ?: "SMS Retriever is unavailable on this device",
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

      val resultData = payload.data
      if (payload.resultCode == Activity.RESULT_OK && resultData != null) {
        val message = resultData.getStringExtra(SmsRetriever.EXTRA_SMS_MESSAGE)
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
            // Case 1: Zero-tap SMS Retriever delivers the message directly without any popup
            val directMessage = extras.getString(SmsRetriever.EXTRA_SMS_MESSAGE)
            if (!directMessage.isNullOrEmpty()) {
              unregisterReceiverSafely()
              sendEvent("onSmsReceived", bundleOf("message" to directMessage))
              return
            }

            // Case 2: One-tap SMS User Consent delivers a consent Intent
            // IMPORTANT: Do NOT call consentIntent.resolveActivity(packageManager) on Android 11+
            // because package visibility filtering makes resolveActivity return null and silently drops the prompt.
            val consentIntent = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
              extras.getParcelable(SmsRetriever.EXTRA_CONSENT_INTENT, Intent::class.java)
            } else {
              @Suppress("DEPRECATION")
              extras.getParcelable(SmsRetriever.EXTRA_CONSENT_INTENT)
            }

            val activity = appContext.currentActivity
            if (consentIntent != null && activity != null) {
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
              } catch (e: Exception) {
                unregisterReceiverSafely()
                sendEvent(
                  "onSmsError",
                  bundleOf(
                    "code" to "CONSENT_LAUNCH_FAILED",
                    "message" to (e.message ?: "Failed to open SMS consent dialog")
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
                "message" to "SMS listener timed out"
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

  private fun computeAppSignatures(context: Context): List<String> {
    val hashes = mutableListOf<String>()
    try {
      val packageName = context.packageName
      val pm = context.packageManager
      val signatures = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
        val info = pm.getPackageInfo(packageName, PackageManager.GET_SIGNING_CERTIFICATES)
        info.signingInfo?.apkContentsSigners ?: emptyArray()
      } else {
        @Suppress("DEPRECATION")
        pm.getPackageInfo(packageName, PackageManager.GET_SIGNATURES).signatures ?: emptyArray()
      }

      for (sig in signatures) {
        val appInfo = "$packageName ${sig.toCharsString()}"
        val digest = MessageDigest.getInstance(HASH_TYPE)
        digest.update(appInfo.toByteArray(StandardCharsets.UTF_8))
        val hashSignature = digest.digest().copyOfRange(0, NUM_HASHED_BYTES)
        val base64Hash = Base64.encodeToString(
          hashSignature,
          Base64.NO_PADDING or Base64.NO_WRAP
        ).substring(0, NUM_BASE64_CHAR)
        hashes.add(base64Hash)
      }
    } catch (_: Exception) {
      // Ignore signature lookup failure
    }
    return hashes
  }
}
