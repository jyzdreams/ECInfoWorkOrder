-- [F09/F11/F13] 追踪各库位的入库批次，现存库存按一批期初库存承接。
CREATE TABLE stock_lots (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  lot_no VARCHAR(128) NOT NULL,
  sku VARCHAR(80) NOT NULL,
  location VARCHAR(80) NOT NULL,
  source_type VARCHAR(16) NOT NULL,
  source_no VARCHAR(128) NOT NULL,
  unit_cost DECIMAL(18,2),
  received_qty DECIMAL(18,3) NOT NULL,
  remaining_qty DECIMAL(18,3) NOT NULL,
  received_at DATETIME(3) NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE(lot_no),
  INDEX idx_stock_lots_sku_location_lifo (sku,location,received_at,id),
  CHECK(source_type IN ('OPENING','GRN','RETURN','ADJUST')),
  CHECK(received_qty > 0 AND remaining_qty >= 0 AND remaining_qty <= received_qty)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

INSERT INTO stock_lots
  (id,lot_no,sku,location,source_type,source_no,unit_cost,received_qty,remaining_qty,received_at)
SELECT seeded.seq,
       CONCAT('LOT-',DATE_FORMAT(UTC_TIMESTAMP(3) + INTERVAL 8 HOUR,'%Y%m%d'),'-',LPAD(seeded.seq,4,'0')),
       seeded.sku_code,
       seeded.warehouse_code,
       'OPENING',
       CONCAT('STOCK-',seeded.balance_id),
       seeded.reference_cost,
       seeded.on_hand_qty,
       seeded.on_hand_qty,
       UTC_TIMESTAMP(3) + INTERVAL 8 HOUR
FROM (
  SELECT ROW_NUMBER() OVER (ORDER BY b.id) seq,
         b.id balance_id,
         b.sku_code,
         b.warehouse_code,
         b.reference_cost,
         b.on_hand_qty
  FROM stock_balances b
  WHERE b.on_hand_qty > 0
) seeded;

-- [F11/F13] 保留升级前 MR 采购单收货来源，并从最新收货批次回推既有领料量。
INSERT INTO stock_lots
  (id,lot_no,sku,location,source_type,source_no,unit_cost,received_qty,remaining_qty,received_at)
SELECT seeded.base_id + seeded.seq,
       CONCAT('LOT-',DATE_FORMAT(UTC_TIMESTAMP(3) + INTERVAL 8 HOUR,'%Y%m%d'),'-',LPAD(seeded.base_id + seeded.seq,4,'0')),
       seeded.sku_code,
       seeded.location,
       'GRN',
       seeded.source_no,
       seeded.unit_price,
       seeded.received_qty,
       GREATEST(
         0,
         seeded.received_qty
           - LEAST(
               seeded.received_qty,
               GREATEST(0,seeded.issued_qty - COALESCE(seeded.newer_received_qty,0))
             )
       ),
       seeded.received_at
FROM (
  SELECT source_rows.*,
         ROW_NUMBER() OVER (
           ORDER BY source_rows.po_id,source_rows.po_line_id,source_rows.received_at,source_rows.receipt_id
         ) seq,
         (SELECT COUNT(*) FROM stock_balances WHERE on_hand_qty > 0) base_id,
         SUM(source_rows.received_qty) OVER (
           PARTITION BY source_rows.po_line_id
           ORDER BY source_rows.received_at DESC,source_rows.receipt_id DESC
           ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING
         ) newer_received_qty
  FROM (
    SELECT p.id po_id,
           l.id po_line_id,
           r.id receipt_id,
           l.sku_code,
           p.po_no location,
           COALESCE(NULLIF(TRIM(r.grn),''),p.po_no) source_no,
           l.unit_price,
           r.received_qty,
           r.received_at,
           COALESCE(issued.issued_qty,0) issued_qty
    FROM po_receipts r
    JOIN po_lines l ON l.id=r.po_line_id
    JOIN purchase_orders p ON p.id=l.po_id
    LEFT JOIN (
      SELECT released.source_id po_id,
             released.mr_line_id,
             SUM(issue.issued_qty) issued_qty
      FROM release_lines released
      JOIN material_issues issue ON issue.release_line_id=released.id
      WHERE released.source_type='PO'
      GROUP BY released.source_id,released.mr_line_id
    ) issued ON issued.po_id=p.id AND issued.mr_line_id=l.mr_line_id
    WHERE p.mr_id IS NOT NULL AND r.received_qty > 0
  ) source_rows
) seeded;
