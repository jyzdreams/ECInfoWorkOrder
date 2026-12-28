ALTER TABLE invoices
 ADD invoice_date DATE, ADD bill_to VARCHAR(200), ADD payment_terms VARCHAR(80),
 ADD items_json JSON, ADD print_count INT UNSIGNED NOT NULL DEFAULT 0;
UPDATE invoices SET invoice_date=DATE(created_at);
ALTER TABLE service_reports MODIFY payment_method ENUM('CASH','TRANSFER','CHEQUE','OTHER','FPS') CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
