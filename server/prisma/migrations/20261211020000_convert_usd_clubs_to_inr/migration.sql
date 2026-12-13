DO $$
DECLARE
  usd_to_inr DOUBLE PRECISION;
BEGIN
  SELECT
    COALESCE((SELECT "fxToUsd" FROM "admin"."Market" WHERE "code" = 'US' LIMIT 1), 1.0)
    / NULLIF(COALESCE((SELECT "fxToUsd" FROM "admin"."Market" WHERE "currency" = 'INR' LIMIT 1), 0.012), 0)
  INTO usd_to_inr;

  IF usd_to_inr IS NULL OR usd_to_inr <= 0 THEN
    usd_to_inr := 1.0 / 0.012;
  END IF;

  IF EXISTS (SELECT 1 FROM "club"."Club" WHERE "currency" = 'USD') THEN
    UPDATE "club"."Variant" v
    SET
      "priceCents" = ROUND(v."priceCents" * usd_to_inr)::INT,
      "costCents" = CASE WHEN v."costCents" IS NOT NULL THEN ROUND(v."costCents" * usd_to_inr)::INT ELSE NULL END
    FROM "club"."Club" c
    WHERE v."clubId" = c."id" AND c."currency" = 'USD';

    UPDATE "club"."Membership" m
    SET
      "balanceCents" = ROUND(m."balanceCents" * usd_to_inr)::INT,
      "limitCents" = ROUND(m."limitCents" * usd_to_inr)::INT,
      "storeCreditCents" = ROUND(m."storeCreditCents" * usd_to_inr)::INT
    FROM "club"."Club" c
    WHERE m."clubId" = c."id" AND c."currency" = 'USD';

    UPDATE "club"."AccountEntry" ae
    SET "amountCents" = ROUND(ae."amountCents" * usd_to_inr)::INT
    FROM "club"."Membership" m
    JOIN "club"."Club" c ON c."id" = m."clubId"
    WHERE ae."membershipId" = m."id" AND c."currency" = 'USD';

    UPDATE "club"."Statement" st
    SET "totalCents" = ROUND(st."totalCents" * usd_to_inr)::INT
    FROM "club"."Club" c
    WHERE st."clubId" = c."id" AND c."currency" = 'USD';

    UPDATE "club"."OrderLine" ol
    SET "unitCents" = ROUND(ol."unitCents" * usd_to_inr)::INT
    FROM "club"."Order" o
    JOIN "club"."Club" c ON c."id" = o."clubId"
    WHERE ol."orderId" = o."id" AND c."currency" = 'USD';

    UPDATE "club"."Order" o
    SET
      "subtotalCents" = ROUND(o."subtotalCents" * usd_to_inr)::INT,
      "taxCents" = ROUND(o."taxCents" * usd_to_inr)::INT,
      "shipCents" = ROUND(o."shipCents" * usd_to_inr)::INT,
      "totalCents" = ROUND(o."totalCents" * usd_to_inr)::INT,
      "storeCreditCents" = ROUND(o."storeCreditCents" * usd_to_inr)::INT,
      "refundedCents" = ROUND(o."refundedCents" * usd_to_inr)::INT,
      "discountCents" = ROUND(o."discountCents" * usd_to_inr)::INT,
      "feeCents" = ROUND(o."feeCents" * usd_to_inr)::INT,
      "payments" = CASE
        WHEN o."payments" IS NOT NULL AND jsonb_typeof(o."payments") = 'array' THEN COALESCE((
          SELECT jsonb_agg(
            CASE
              WHEN jsonb_typeof(elem) = 'object' AND (elem ? 'cents') AND jsonb_typeof(elem->'cents') = 'number'
                THEN jsonb_set(elem, '{cents}', to_jsonb(ROUND((elem->>'cents')::DOUBLE PRECISION * usd_to_inr)::INT))
              ELSE elem
            END
          )
          FROM jsonb_array_elements(o."payments") elem
        ), '[]'::jsonb)
        ELSE o."payments"
      END,
      "refundLog" = CASE
        WHEN o."refundLog" IS NOT NULL AND jsonb_typeof(o."refundLog") = 'array' THEN COALESCE((
          SELECT jsonb_agg(
            CASE
              WHEN jsonb_typeof(elem) = 'object' THEN (
                SELECT jsonb_object_agg(
                  kv.key,
                  CASE
                    WHEN kv.key IN ('cents', 'cashCents', 'cardCents', 'upiCents', 'accountCents', 'creditCents') AND jsonb_typeof(kv.value) = 'number'
                      THEN to_jsonb(ROUND((kv.value::TEXT)::DOUBLE PRECISION * usd_to_inr)::INT)
                    ELSE kv.value
                  END
                )
                FROM jsonb_each(elem) kv
              )
              ELSE elem
            END
          )
          FROM jsonb_array_elements(o."refundLog") elem
        ), '[]'::jsonb)
        ELSE o."refundLog"
      END
    FROM "club"."Club" c
    WHERE o."clubId" = c."id" AND c."currency" = 'USD';

    UPDATE "club"."PurchaseOrderLine" pl
    SET "costCents" = ROUND(pl."costCents" * usd_to_inr)::INT
    FROM "club"."PurchaseOrder" po
    JOIN "club"."Club" c ON c."id" = po."clubId"
    WHERE pl."purchaseOrderId" = po."id" AND c."currency" = 'USD';

    UPDATE "club"."PurchaseOrder" po
    SET "totalCostCents" = ROUND(po."totalCostCents" * usd_to_inr)::INT
    FROM "club"."Club" c
    WHERE po."clubId" = c."id" AND c."currency" = 'USD';

    UPDATE "club"."ReturnRequest" rr
    SET "refundCents" = ROUND(rr."refundCents" * usd_to_inr)::INT
    FROM "club"."Club" c
    WHERE rr."clubId" = c."id" AND c."currency" = 'USD';

    UPDATE "club"."DamageLog" dl
    SET "costCents" = ROUND(dl."costCents" * usd_to_inr)::INT
    FROM "club"."Club" c
    WHERE dl."clubId" = c."id" AND c."currency" = 'USD';

    UPDATE "club"."Promotion" pr
    SET
      "minSubtotalCents" = ROUND(pr."minSubtotalCents" * usd_to_inr)::INT,
      "value" = CASE WHEN pr."kind" = 'AMOUNT' THEN ROUND(pr."value" * usd_to_inr)::INT ELSE pr."value" END
    FROM "club"."Club" c
    WHERE pr."clubId" = c."id" AND c."currency" = 'USD';

    UPDATE "club"."CashUp" cu
    SET
      "floatCents" = ROUND(cu."floatCents" * usd_to_inr)::INT,
      "expectedCashCents" = ROUND(cu."expectedCashCents" * usd_to_inr)::INT,
      "countedCashCents" = ROUND(cu."countedCashCents" * usd_to_inr)::INT,
      "varianceCents" = ROUND(cu."varianceCents" * usd_to_inr)::INT,
      "cardCents" = ROUND(cu."cardCents" * usd_to_inr)::INT
    FROM "club"."Club" c
    WHERE cu."clubId" = c."id" AND c."currency" = 'USD';

    UPDATE "admin"."Payout" po
    SET
      "currency" = 'INR',
      "grossCents" = ROUND(po."grossCents" * usd_to_inr)::INT,
      "refundCents" = ROUND(po."refundCents" * usd_to_inr)::INT,
      "feeCents" = ROUND(po."feeCents" * usd_to_inr)::INT,
      "netCents" = ROUND(po."netCents" * usd_to_inr)::INT
    FROM "club"."Club" c
    WHERE po."clubId" = c."id" AND c."currency" = 'USD';

    UPDATE "admin"."Dispute" dp
    SET "amountCents" = ROUND(dp."amountCents" * usd_to_inr)::INT
    FROM "club"."Club" c
    WHERE dp."clubId" = c."id" AND c."currency" = 'USD';

    UPDATE "club"."Club"
    SET
      "currency" = 'INR',
      "shipFeeCents" = ROUND("shipFeeCents" * usd_to_inr)::INT,
      "minOrderCents" = ROUND("minOrderCents" * usd_to_inr)::INT
    WHERE "currency" = 'USD';
  END IF;
END $$;
