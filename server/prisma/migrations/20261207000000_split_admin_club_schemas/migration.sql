-- Split the Armerd database across three PostgreSQL schemas:
--   public  shared identity & player-level tables (User, SavedAddress, Notification)
--   admin   platform governance, master catalogue, markets, logistics & payouts
--   club    venue / pro-shop operational tables and enums
-- ALTER TYPE / ALTER TABLE ... SET SCHEMA moves tables, rows, indexes, sequences,
-- check constraints and foreign keys in place without dropping or copying data.

CREATE SCHEMA IF NOT EXISTS "admin";
CREATE SCHEMA IF NOT EXISTS "club";

-- Enums -> club
ALTER TYPE "public"."StaffRole" SET SCHEMA "club";
ALTER TYPE "public"."ClubStatus" SET SCHEMA "club";
ALTER TYPE "public"."Channel" SET SCHEMA "club";
ALTER TYPE "public"."Fulfilment" SET SCHEMA "club";
ALTER TYPE "public"."OrderStatus" SET SCHEMA "club";
ALTER TYPE "public"."PaymentMethod" SET SCHEMA "club";
ALTER TYPE "public"."PaymentStatus" SET SCHEMA "club";
ALTER TYPE "public"."MoveReason" SET SCHEMA "club";
ALTER TYPE "public"."PurchaseOrderStatus" SET SCHEMA "club";
ALTER TYPE "public"."StringJobStatus" SET SCHEMA "club";
ALTER TYPE "public"."ReturnStatus" SET SCHEMA "club";
ALTER TYPE "public"."ReturnCondition" SET SCHEMA "club";
ALTER TYPE "public"."ReturnResolution" SET SCHEMA "club";
ALTER TYPE "public"."DamageOutcome" SET SCHEMA "club";

-- Platform & admin tables -> admin
ALTER TABLE "public"."CategoryTemplate" SET SCHEMA "admin";
ALTER TABLE "public"."AuditLog" SET SCHEMA "admin";
ALTER TABLE "public"."CatalogItem" SET SCHEMA "admin";
ALTER TABLE "public"."Market" SET SCHEMA "admin";
ALTER TABLE "public"."PlatformSetting" SET SCHEMA "admin";
ALTER TABLE "public"."CatalogRequest" SET SCHEMA "admin";
ALTER TABLE "public"."Payout" SET SCHEMA "admin";
ALTER TABLE "public"."Dispute" SET SCHEMA "admin";
ALTER TABLE "public"."SearchLog" SET SCHEMA "admin";
ALTER TABLE "public"."Rider" SET SCHEMA "admin";
ALTER TABLE "public"."DeliveryBatch" SET SCHEMA "admin";
ALTER TABLE "public"."Delivery" SET SCHEMA "admin";
ALTER TABLE "public"."RiderPayout" SET SCHEMA "admin";
ALTER TABLE "public"."Waitlist" SET SCHEMA "admin";

-- Venue & pro-shop tables -> club
ALTER TABLE "public"."Club" SET SCHEMA "club";
ALTER TABLE "public"."Location" SET SCHEMA "club";
ALTER TABLE "public"."ClubStaff" SET SCHEMA "club";
ALTER TABLE "public"."Membership" SET SCHEMA "club";
ALTER TABLE "public"."AccountEntry" SET SCHEMA "club";
ALTER TABLE "public"."Statement" SET SCHEMA "club";
ALTER TABLE "public"."Product" SET SCHEMA "club";
ALTER TABLE "public"."Variant" SET SCHEMA "club";
ALTER TABLE "public"."StockMovement" SET SCHEMA "club";
ALTER TABLE "public"."Order" SET SCHEMA "club";
ALTER TABLE "public"."OrderLine" SET SCHEMA "club";
ALTER TABLE "public"."OrderEvent" SET SCHEMA "club";
ALTER TABLE "public"."StringJob" SET SCHEMA "club";
ALTER TABLE "public"."Vendor" SET SCHEMA "club";
ALTER TABLE "public"."PurchaseOrder" SET SCHEMA "club";
ALTER TABLE "public"."PurchaseOrderLine" SET SCHEMA "club";
ALTER TABLE "public"."PurchaseOrderEvent" SET SCHEMA "club";
ALTER TABLE "public"."ReturnRequest" SET SCHEMA "club";
ALTER TABLE "public"."ReturnLine" SET SCHEMA "club";
ALTER TABLE "public"."DamageLog" SET SCHEMA "club";
ALTER TABLE "public"."ClosedDay" SET SCHEMA "club";
ALTER TABLE "public"."ClubAlert" SET SCHEMA "club";
ALTER TABLE "public"."Promotion" SET SCHEMA "club";
ALTER TABLE "public"."ProductImage" SET SCHEMA "club";
ALTER TABLE "public"."CashUp" SET SCHEMA "club";
