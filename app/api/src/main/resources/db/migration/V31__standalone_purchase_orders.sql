-- [F10/F11] 支持常规补货 PO；明细保留物料快照，以便无 MR 单据独立查询与收货。
ALTER TABLE purchase_orders MODIFY mr_id BIGINT NULL;
ALTER TABLE po_lines MODIFY mr_line_id BIGINT NULL;

ALTER TABLE po_lines
  ADD sku_code VARCHAR(80),
  ADD item_name VARCHAR(200),
  ADD model VARCHAR(120),
  ADD unit VARCHAR(30),
  ADD warehouse_code VARCHAR(80);

UPDATE po_lines l
JOIN mr_lines m ON m.id=l.mr_line_id
SET l.sku_code=m.sku_code,
    l.item_name=m.item_name,
    l.model=m.model;

ALTER TABLE po_lines
  MODIFY sku_code VARCHAR(80) NOT NULL,
  MODIFY item_name VARCHAR(200) NOT NULL,
  ADD CONSTRAINT chk_po_line_standalone_location
    CHECK (mr_line_id IS NOT NULL OR warehouse_code IS NOT NULL);
