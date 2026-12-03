-- CreateIndex
CREATE INDEX "AccountEntry_membershipId_createdAt_idx" ON "AccountEntry"("membershipId", "createdAt");

-- CreateIndex
CREATE INDEX "AuditLog_actorId_idx" ON "AuditLog"("actorId");

-- CreateIndex
CREATE INDEX "AuditLog_action_createdAt_idx" ON "AuditLog"("action", "createdAt");

-- CreateIndex
CREATE INDEX "AuditLog_target_idx" ON "AuditLog"("target");

-- CreateIndex
CREATE INDEX "Delivery_status_country_idx" ON "Delivery"("status", "country");

-- CreateIndex
CREATE INDEX "Delivery_batchId_idx" ON "Delivery"("batchId");

-- CreateIndex
CREATE INDEX "Delivery_riderId_status_idx" ON "Delivery"("riderId", "status");

-- CreateIndex
CREATE INDEX "Delivery_clubId_idx" ON "Delivery"("clubId");

-- CreateIndex
CREATE INDEX "DeliveryBatch_country_status_idx" ON "DeliveryBatch"("country", "status");

-- CreateIndex
CREATE INDEX "DeliveryBatch_riderId_status_idx" ON "DeliveryBatch"("riderId", "status");

-- CreateIndex
CREATE INDEX "Membership_userId_idx" ON "Membership"("userId");

-- CreateIndex
CREATE INDEX "Order_clubId_createdAt_idx" ON "Order"("clubId", "createdAt");

-- CreateIndex
CREATE INDEX "Order_customerId_createdAt_idx" ON "Order"("customerId", "createdAt");

-- CreateIndex
CREATE INDEX "Order_channel_status_createdAt_idx" ON "Order"("channel", "status", "createdAt");

-- CreateIndex
CREATE INDEX "Order_membershipId_idx" ON "Order"("membershipId");

-- CreateIndex
CREATE INDEX "OrderEvent_orderId_idx" ON "OrderEvent"("orderId");

-- CreateIndex
CREATE INDEX "OrderLine_orderId_idx" ON "OrderLine"("orderId");

-- CreateIndex
CREATE INDEX "OrderLine_variantId_idx" ON "OrderLine"("variantId");

-- CreateIndex
CREATE INDEX "Payout_status_idx" ON "Payout"("status");

-- CreateIndex
CREATE INDEX "Product_clubId_archived_idx" ON "Product"("clubId", "archived");

-- CreateIndex
CREATE INDEX "PurchaseOrderLine_purchaseOrderId_idx" ON "PurchaseOrderLine"("purchaseOrderId");

-- CreateIndex
CREATE INDEX "ReturnLine_returnId_idx" ON "ReturnLine"("returnId");

-- CreateIndex
CREATE INDEX "ReturnRequest_clubId_status_idx" ON "ReturnRequest"("clubId", "status");

-- CreateIndex
CREATE INDEX "ReturnRequest_orderId_idx" ON "ReturnRequest"("orderId");

-- CreateIndex
CREATE INDEX "Rider_country_status_online_idx" ON "Rider"("country", "status", "online");

-- CreateIndex
CREATE INDEX "RiderPayout_riderId_status_idx" ON "RiderPayout"("riderId", "status");

-- CreateIndex
CREATE INDEX "StockMovement_variantId_idx" ON "StockMovement"("variantId");

-- CreateIndex
CREATE INDEX "StockMovement_clubId_createdAt_idx" ON "StockMovement"("clubId", "createdAt");

-- CreateIndex
CREATE INDEX "StringJob_orderId_idx" ON "StringJob"("orderId");

-- CreateIndex
CREATE INDEX "Variant_productId_idx" ON "Variant"("productId");

-- Money can never go negative, and a refund can never exceed what was charged. The app enforces this too;
-- these make the database refuse a bad write from any path (a script, a future bug, a manual fix).
ALTER TABLE "Order" ADD CONSTRAINT "Order_money_check" CHECK ("totalCents" >= 0 AND "shipCents" >= 0 AND "feeCents" >= 0 AND "refundedCents" >= 0 AND "refundedCents" <= "totalCents");
ALTER TABLE "Variant" ADD CONSTRAINT "Variant_price_check" CHECK ("priceCents" >= 0 AND ("costCents" IS NULL OR "costCents" >= 0));
ALTER TABLE "OrderLine" ADD CONSTRAINT "OrderLine_qty_check" CHECK ("qty" > 0 AND "unitCents" >= 0);
ALTER TABLE "Delivery" ADD CONSTRAINT "Delivery_attempts_check" CHECK ("pickupAttempts" >= 0 AND "dropAttempts" >= 0);
ALTER TABLE "RiderPayout" ADD CONSTRAINT "RiderPayout_amount_check" CHECK ("amountCents" >= 0);
