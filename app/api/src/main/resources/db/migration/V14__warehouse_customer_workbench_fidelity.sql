ALTER TABLE customers ADD name_en VARCHAR(200), ADD customer_type VARCHAR(20) DEFAULT 'PRIVATE',
 ADD region VARCHAR(8), ADD grade CHAR(1) DEFAULT 'B', ADD enabled BOOLEAN NOT NULL DEFAULT TRUE,
 ADD accounting_contact VARCHAR(120), ADD j_number VARCHAR(80), ADD contacts_json JSON, ADD addresses_json JSON;
ALTER TABLE material_requests ADD manual_contract_id BIGINT, ADD manual_type CHAR(1),
 ADD FOREIGN KEY(manual_contract_id) REFERENCES contracts(id);
INSERT INTO role_permissions SELECT id,'warehouse.manual' FROM roles WHERE code IN ('WAREHOUSE','ADMIN','SUPERVISOR');
ALTER TABLE stock_balances ADD category VARCHAR(80), ADD model VARCHAR(120), ADD brand VARCHAR(100),
 ADD unit VARCHAR(30), ADD safety_qty DECIMAL(18,3) NOT NULL DEFAULT 0, ADD reference_cost DECIMAL(18,2);
CREATE TABLE suppliers (
 id BIGINT PRIMARY KEY AUTO_INCREMENT,name VARCHAR(200) UNIQUE NOT NULL,contact VARCHAR(100),phone VARCHAR(40)
) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
CREATE TABLE supplier_prices (
 supplier_id BIGINT NOT NULL,sku_code VARCHAR(80) NOT NULL,unit_price DECIMAL(18,2) NOT NULL CHECK(unit_price>=0),
 PRIMARY KEY(supplier_id,sku_code),FOREIGN KEY(supplier_id) REFERENCES suppliers(id)
) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
ALTER TABLE purchase_orders ADD expected_date DATE;
ALTER TABLE po_lines ADD unit_price DECIMAL(18,2);
ALTER TABLE po_receipts ADD grn VARCHAR(128);
ALTER TABLE material_releases ADD scope_note VARCHAR(500);
CREATE TABLE stock_movements (
 id BIGINT PRIMARY KEY AUTO_INCREMENT,sku_code VARCHAR(80) NOT NULL,location VARCHAR(80) NOT NULL,
 kind VARCHAR(20) NOT NULL,qty DECIMAL(18,3) NOT NULL,reason VARCHAR(500) NOT NULL,
 actor BIGINT NOT NULL,created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 FOREIGN KEY(actor) REFERENCES users(id),INDEX(sku_code,created_at)
) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
