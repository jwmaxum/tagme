package expo.modules.tagmedevice

import android.app.Activity
import android.os.Handler
import android.os.Looper
import com.android.billingclient.api.*
import expo.modules.kotlin.Promise
import org.json.JSONObject

// Only one Play sheet may be pending. A killed app recovers purchases via
// queryPurchasesAsync. The server owns validation, the credit grant and consumption.
internal class PlayPoints {
  private val main = Handler(Looper.getMainLooper())
  private val sku = "tagme_points_10000"
  private var current: BillingClient? = null
  private var waiting: Promise? = null
  private var sequence = 0
  private val timeout = Runnable { finish("retry") }

  fun close() { main.post { finish("retry") } }

  private fun finish(status: String, value: String = "") {
    main.removeCallbacks(timeout)
    val result = waiting
    waiting = null
    sequence++
    runCatching { current?.endConnection() }
    current = null
    result?.resolve(JSONObject().put("status", status).put("value", value).toString())
  }

  private fun receive(code: Int, purchases: List<Purchase>?, account: String, buying: Boolean) {
    if (code == BillingClient.BillingResponseCode.USER_CANCELED) return finish("cancel")
    if (code != BillingClient.BillingResponseCode.OK) return finish("retry")
    val item = purchases?.firstOrNull { it.products == listOf(sku) }
      ?: return finish(if (buying) "retry" else "empty")
    if (item.accountIdentifiers?.obfuscatedAccountId != account) return finish("different")
    when (item.purchaseState) {
      Purchase.PurchaseState.PURCHASED -> finish("purchased", item.purchaseToken)
      Purchase.PurchaseState.PENDING -> finish("pending")
      else -> finish("retry")
    }
  }

  fun start(activity: Activity?, op: String, product: String, price: String, account: String, promise: Promise) {
    main.post {
      if (activity == null || waiting != null || product != sku ||
          !account.matches(Regex("[a-f0-9]{64}")) || op !in listOf("buy","recover","quote")) {
        promise.resolve(JSONObject().put("status","retry").toString())
        return@post
      }
      waiting = promise
      val key = ++sequence
      fun guard(block: () -> Unit) {
        main.post {
          if (sequence == key) try { block() } catch (_: Exception) { finish("retry") }
        }
      }
      main.postDelayed(timeout, 30000)
      guard {
        val client = BillingClient.newBuilder(activity.applicationContext)
          .setListener { result, purchases ->
            if (op == "buy") guard { receive(result.responseCode, purchases, account, true) }
          }
          .enablePendingPurchases(PendingPurchasesParams.newBuilder().enableOneTimeProducts().build())
          .build()
        current = client
        val type = BillingClient.ProductType.INAPP
        client.startConnection(object: BillingClientStateListener {
          override fun onBillingServiceDisconnected() = guard { finish("retry") }
          override fun onBillingSetupFinished(result: BillingResult) = guard setup@{
            if (result.responseCode != 0) return@setup finish("retry")
            if (op == "recover") {
              client.queryPurchasesAsync(QueryPurchasesParams.newBuilder().setProductType(type).build()) { res, purchases ->
                guard { receive(res.responseCode, purchases, account, false) }
              }
              return@setup
            }
            val selected = QueryProductDetailsParams.Product.newBuilder().setProductId(sku).setProductType(type).build()
            val query = QueryProductDetailsParams.newBuilder().setProductList(listOf(selected)).build()
            client.queryProductDetailsAsync(query) { res, data ->
              guard details@{
                val item = data.productDetailsList.singleOrNull { it.productId == sku }
                val offer = item?.oneTimePurchaseOfferDetailsList?.singleOrNull()
                if (res.responseCode != 0 || item == null || offer == null ||
                    offer.priceCurrencyCode != "KRW" || offer.priceAmountMicros != 10_000_000_000L) {
                  return@details finish("unavailable")
                }
                if (op == "quote") return@details finish("quote", offer.formattedPrice)
                if (price != offer.formattedPrice || activity.isFinishing || activity.isDestroyed)
                  return@details finish("retry")
                val params = BillingFlowParams.ProductDetailsParams.newBuilder()
                  .setProductDetails(item).apply {
                    offer.offerToken?.let { setOfferToken(it) }
                  }.build()
                val flow = BillingFlowParams.newBuilder().setObfuscatedAccountId(account)
                  .setProductDetailsParamsList(listOf(params)).build()
                main.removeCallbacks(timeout)
                main.postDelayed(timeout, 240000)
                val launch = client.launchBillingFlow(activity,flow)
                if (launch.responseCode != 0) finish("retry")
              }
            }
          }
        })
      }
    }
  }
}
