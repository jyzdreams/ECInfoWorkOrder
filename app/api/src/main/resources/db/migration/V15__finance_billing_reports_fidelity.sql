CREATE TABLE billing_profiles (
 customer_id BIGINT PRIMARY KEY, bill_to VARCHAR(200) NOT NULL, payment_terms VARCHAR(80) NOT NULL,
 billing_contact VARCHAR(100), billing_phone VARCHAR(40), billing_email VARCHAR(200), billing_note VARCHAR(500),
 FOREIGN KEY(customer_id) REFERENCES customers(id) ON DELETE RESTRICT
) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
CREATE TABLE billing_periods (
 id BIGINT PRIMARY KEY AUTO_INCREMENT, plan_id BIGINT NOT NULL, seq INT NOT NULL,
 start_date DATE NOT NULL,end_date DATE NOT NULL,due_date DATE NOT NULL,amount DECIMAL(18,2) NOT NULL,
 UNIQUE(plan_id,seq),CHECK(start_date<=end_date AND amount>0),
 FOREIGN KEY(plan_id) REFERENCES maintenance_plans(id) ON DELETE RESTRICT
) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
ALTER TABLE invoices ADD period_id BIGINT UNIQUE, ADD FOREIGN KEY(period_id) REFERENCES billing_periods(id) ON DELETE RESTRICT;
INSERT INTO role_permissions SELECT id,'field.reports' FROM roles WHERE code IN ('ADMIN','SUPERVISOR','CS','FINANCE','QUOTER');
CREATE VIEW field_documents AS
SELECT s.id,'service_reports' entity,d.order_id,s.submitted_by,s.submitted_at,s.content_json,s.missing_signature,s.missing_reason
FROM service_reports s JOIN dispatches d ON d.id=s.dispatch_id
UNION ALL
SELECT id,'completion_papers',order_id,submitted_by,submitted_at,content_json,missing_signature,missing_reason FROM completion_papers;
