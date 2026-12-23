import assert from "node:assert/strict";
import test from "node:test";
import { verifiedPlayOrder } from "../billing";
import { PLAY_POINTS, PLAY_PRODUCT, DEFAULT_REQUEST_CREDITS } from "../config";

const account = "a".repeat(64);
const offer = { quantity:1, refundableQuantity:1, consumptionState:"CONSUMPTION_STATE_YET_TO_BE_CONSUMED" };
const line = { productId:PLAY_PRODUCT, productOfferDetails:offer };
const order = { purchaseStateContext:{purchaseState:"PURCHASED"}, obfuscatedExternalAccountId:account,
  testPurchaseContext:{}, productLineItem:[line] };

test("Play test orders require the correct account, one SKU and completed payment", () => {
  assert.deepEqual(verifiedPlayOrder(order, account, true), {consumed:false,test:true});
  assert.throws(() => verifiedPlayOrder(order,"b".repeat(64),true));
  for (const change of [
    {testPurchaseContext:undefined}, {productLineItem:[]}, {productLineItem:[line,line]},
    {productLineItem:[{...line,productId:"other"}]},
    {purchaseStateContext:{purchaseState:"PENDING"}}, {purchaseStateContext:{purchaseState:"CANCELLED"}},
    ...[{quantity:0},{quantity:2},{refundableQuantity:0},{consumptionState:"UNKNOWN"}]
      .map(c=>({productLineItem:[{...line,productOfferDetails:{...offer,...c}}]})),
  ]) assert.throws(()=>verifiedPlayOrder({...order,...change},account,true));
  assert.equal(PLAY_POINTS,10000);
  assert.equal(DEFAULT_REQUEST_CREDITS,500);
});

test("Play consumption is recognized separately for grant recovery",()=>{
  const productOfferDetails={...offer,consumptionState:"CONSUMPTION_STATE_CONSUMED"};
  assert.equal(verifiedPlayOrder({...order,productLineItem:[{...line,productOfferDetails}]},account,true).consumed,true);
});
