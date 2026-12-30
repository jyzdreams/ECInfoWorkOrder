ALTER TABLE stock_movements
  ADD COLUMN lot_no VARCHAR(64) NULL AFTER qty;
