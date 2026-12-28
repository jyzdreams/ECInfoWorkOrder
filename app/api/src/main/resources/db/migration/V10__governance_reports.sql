-- [F33] 异常独立登记，永不级联修改原单。
CREATE TABLE change_requests (
 id BIGINT AUTO_INCREMENT PRIMARY KEY,request_no VARCHAR(80) NOT NULL UNIQUE,
 change_type ENUM('CANCEL_ORDER','MATERIAL_CHANGE','REFUND') NOT NULL,
 quotation_id BIGINT,mr_id BIGINT,po_id BIGINT,work_order_id BIGINT,invoice_id BIGINT,
 summary VARCHAR(250) NOT NULL,detail_json JSON NOT NULL,
 status ENUM('PENDING','APPROVED','REJECTED','CLOSED') NOT NULL DEFAULT 'PENDING',
 resolution_note VARCHAR(1000),requested_by BIGINT NOT NULL,reviewed_by BIGINT,
 created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),reviewed_at DATETIME(3),
 INDEX(status,created_at),CHECK(COALESCE(quotation_id,mr_id,po_id,work_order_id,invoice_id) IS NOT NULL),
 FOREIGN KEY(quotation_id) REFERENCES quotations(id), FOREIGN KEY(mr_id) REFERENCES material_requests(id),
 FOREIGN KEY(po_id) REFERENCES purchase_orders(id), FOREIGN KEY(work_order_id) REFERENCES work_orders(id),
 FOREIGN KEY(invoice_id) REFERENCES invoices(id), FOREIGN KEY(requested_by) REFERENCES users(id),
 FOREIGN KEY(reviewed_by) REFERENCES users(id)
);
-- [F34] 旧单未写区域时按建单人归属；主管目录不参与数据授权。
CREATE VIEW order_regions AS SELECT o.id,COALESCE(o.region_code,u.region_code) region_code
 FROM work_orders o JOIN users u ON u.id=o.created_by;
INSERT INTO role_permissions SELECT id,'reports.read' FROM roles WHERE code IN
 ('CS','TENDER','QUOTER','SUPERVISOR','WAREHOUSE','TECHNICIAN','FINANCE','ADMIN');
INSERT INTO role_permissions SELECT id,'changes.read' FROM roles WHERE code IN ('QUOTER','SUPERVISOR','WAREHOUSE','FINANCE','ADMIN');
INSERT INTO role_permissions SELECT id,'changes.write' FROM roles WHERE code IN ('QUOTER','SUPERVISOR','WAREHOUSE','FINANCE','ADMIN');
INSERT INTO role_permissions SELECT id,'changes.review' FROM roles WHERE code IN ('SUPERVISOR','ADMIN');
INSERT INTO role_permissions SELECT id,'audit.read' FROM roles WHERE code='ADMIN';
-- [F34/C-03] 客服可选主管，仓库可操作物料，均不因此获得派工明细。
DELETE FROM role_permissions WHERE permission='dispatch.read' AND role_id IN
 (SELECT id FROM roles WHERE code IN ('CS','WAREHOUSE'));
