ALTER TABLE stock_balances ADD sales_price DECIMAL(14,2), ADD origin VARCHAR(80);
ALTER TABLE po_receipts ADD remark VARCHAR(500);
ALTER TABLE material_returns ADD remark VARCHAR(500);
ALTER TABLE supplier_prices ADD id BIGINT NOT NULL AUTO_INCREMENT UNIQUE;
