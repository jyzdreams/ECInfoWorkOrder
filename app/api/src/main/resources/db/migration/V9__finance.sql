-- [F29/F30] 原始票据及现场收款快照。status 保存开票时状态，实时结算状态由净额计算。
CREATE TABLE invoices (
 id BIGINT PRIMARY KEY AUTO_INCREMENT, invoice_no VARCHAR(128) NOT NULL UNIQUE,
 contract_id BIGINT NOT NULL, quotation_id BIGINT, order_id BIGINT,
 amount DECIMAL(18,2) NOT NULL CHECK(amount>0), due_date DATE NOT NULL,
 missing_docs BOOLEAN NOT NULL, missing_description VARCHAR(500), waiver_reason VARCHAR(500),
 field_paid_exempt BOOLEAN NOT NULL, status ENUM('UNPAID','PARTIAL','PAID','REVERSED') NOT NULL,
 created_by BIGINT NOT NULL, created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 CHECK(NOT missing_docs OR (waiver_reason IS NOT NULL AND LENGTH(TRIM(waiver_reason))>0)),
 FOREIGN KEY(contract_id) REFERENCES contracts(id), FOREIGN KEY(quotation_id) REFERENCES quotations(id),
 FOREIGN KEY(order_id) REFERENCES work_orders(id), FOREIGN KEY(created_by) REFERENCES users(id)
);
-- [F31] 流水与分摊各自唯一。
CREATE TABLE payments (
 id BIGINT PRIMARY KEY AUTO_INCREMENT,channel VARCHAR(64) NOT NULL,reference_no VARCHAR(128) NOT NULL,
 amount DECIMAL(18,2) NOT NULL CHECK(amount>0),received_at DATETIME NOT NULL,
 source_type ENUM('BANK','FIELD','CASH','CHEQUE') NOT NULL,handover_status VARCHAR(32) NOT NULL,remark VARCHAR(500),
 created_by BIGINT NOT NULL,created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 UNIQUE(channel,reference_no),FOREIGN KEY(created_by) REFERENCES users(id)
);
CREATE TABLE payment_allocations (
 id BIGINT PRIMARY KEY AUTO_INCREMENT,payment_id BIGINT NOT NULL,invoice_id BIGINT NOT NULL,
 amount DECIMAL(18,2) NOT NULL CHECK(amount>0),created_by BIGINT NOT NULL,created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 UNIQUE(payment_id,invoice_id),FOREIGN KEY(payment_id) REFERENCES payments(id),
 FOREIGN KEY(invoice_id) REFERENCES invoices(id),FOREIGN KEY(created_by) REFERENCES users(id)
);
-- [F32/门禁9] 仅追加红字，统一净额口径。
CREATE TABLE finance_reversals (
 id BIGINT PRIMARY KEY AUTO_INCREMENT,target_type ENUM('INVOICE','PAYMENT','ALLOCATION') NOT NULL,
 target_id BIGINT NOT NULL,amount DECIMAL(18,2) NOT NULL CHECK(amount>0),
 reason VARCHAR(500) NOT NULL CHECK(LENGTH(TRIM(reason))>0),
 operator_id BIGINT NOT NULL,created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 INDEX(target_type,target_id),FOREIGN KEY(operator_id) REFERENCES users(id)
);
CREATE VIEW finance_offsets AS SELECT target_type,target_id,SUM(amount) reversed FROM finance_reversals GROUP BY target_type,target_id;
CREATE VIEW finance_allocated AS SELECT a.*,a.amount-COALESCE(r.reversed,0) net FROM payment_allocations a
 LEFT JOIN finance_offsets r ON r.target_type='ALLOCATION' AND r.target_id=a.id;
INSERT INTO role_permissions SELECT id,'finance.read' FROM roles WHERE code IN ('FINANCE','ADMIN');
INSERT INTO role_permissions SELECT id,'finance.write' FROM roles WHERE code='FINANCE';
