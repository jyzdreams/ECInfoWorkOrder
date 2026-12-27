INSERT IGNORE INTO role_permissions SELECT id,'quotes.read' FROM roles WHERE code='TENDER';
ALTER TABLE tenders ADD tender_category VARCHAR(8), ADD received_date DATE, ADD tender_source VARCHAR(64),
 ADD reply_method VARCHAR(64), ADD region_code VARCHAR(32), ADD submitted_amount DECIMAL(14,2),
 ADD receipt_no VARCHAR(80), ADD remark VARCHAR(1000);
ALTER TABLE quotations ADD title VARCHAR(200), ADD valid_until DATE, ADD lead_time VARCHAR(80),
 ADD payment_terms VARCHAR(120), ADD warranty_period VARCHAR(80), ADD remark VARCHAR(1000);
