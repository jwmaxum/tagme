package expo.modules.tagmedevice

import android.annotation.SuppressLint
import android.content.Context
import android.os.Build
import android.telephony.SubscriptionManager
import android.telephony.TelephonyManager
import android.util.Base64
import com.google.android.play.core.integrity.IntegrityManagerFactory
import com.google.android.play.core.integrity.StandardIntegrityManager
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import org.json.JSONObject
import java.security.MessageDigest
import java.util.Locale

class TagMeDeviceModule : Module() {
  private val points = PlayPoints()
  override fun definition() = ModuleDefinition {
    Name("TagMeDevice")
    AsyncFunction("play") { operation: String, product: String, price: String, account: String, promise: Promise ->
      points.start(appContext.currentActivity, operation, product, price, account, promise)
    }
    OnDestroy { points.close() }
    AsyncFunction("read") { proof: String, promise: Promise ->
      try {
        val context = appContext.reactContext?.applicationContext ?: error("Unavailable")
        val (number, region) = currentLine(context)
        require(number.isNotBlank() && region.length == 2 && proof.length in 1..1400)
        // Only native telephony can supply the number. Bind this scan and line to a single verdict.
        val input = listOf("tagme-sim-v1", proof, number, region).joinToString("\n")
        val hash = MessageDigest.getInstance("SHA-256").digest(input.toByteArray(Charsets.UTF_8))
        val encoded = Base64.encodeToString(hash, Base64.URL_SAFE or Base64.NO_WRAP or Base64.NO_PADDING)
        val prepare = StandardIntegrityManager.PrepareIntegrityTokenRequest.builder()
          .setCloudProjectNumber(753590421363L).build()
        val request = StandardIntegrityManager.StandardIntegrityTokenRequest.builder()
          .setRequestHash(encoded).build()
        IntegrityManagerFactory.createStandard(context).prepareIntegrityToken(prepare)
          .addOnSuccessListener { provider ->
            provider.request(request)
              .addOnSuccessListener { verdict ->
                promise.resolve(JSONObject().put("number", number).put("region", region)
                  .put("token", verdict.token()).toString())
              }
              .addOnFailureListener { promise.resolve("") }
          }
          .addOnFailureListener { promise.resolve("") }
      } catch (_: Exception) {
        promise.resolve("")
      }
    }
  }

  @SuppressLint("MissingPermission")
  @Suppress("DEPRECATION")
  private fun currentLine(context: Context): Pair<String,String> {
    val id = SubscriptionManager.getDefaultSubscriptionId()
    require(id != SubscriptionManager.INVALID_SUBSCRIPTION_ID)
    if (Build.VERSION.SDK_INT >= 29) require(id != SubscriptionManager.DEFAULT_SUBSCRIPTION_ID)
    val manager = context.getSystemService(TelephonyManager::class.java)!!.createForSubscriptionId(id)
    val number = if (Build.VERSION.SDK_INT >= 33) {
      context.getSystemService(SubscriptionManager::class.java)!!.getPhoneNumber(id)
    } else manager.line1Number.orEmpty()
    return number.trim() to manager.simCountryIso.orEmpty().uppercase(Locale.ROOT)
  }
}
