ALTER TABLE customers ADD import_code VARCHAR(80) UNIQUE;
ALTER TABLE invoices ADD payment_method VARCHAR(40), ADD warranty VARCHAR(120), ADD job_code VARCHAR(128),
 ADD delivery_method VARCHAR(80), ADD invoice_note VARCHAR(500), ADD short_reason VARCHAR(500);
CREATE TABLE receipt_numbers (
 payment_id BIGINT PRIMARY KEY,receipt_no VARCHAR(20) UNIQUE NOT NULL,
 FOREIGN KEY(payment_id) REFERENCES payments(id)
);
INSERT INTO receipt_numbers SELECT id,concat('EC',date_format(received_at,'%Y%m'),lpad(row_number() over(partition by date_format(received_at,'%Y%m') order by id),4,'0')) FROM payments;
CREATE TABLE receipt_sequences(month_key CHAR(6) PRIMARY KEY,last_no INT NOT NULL CHECK(last_no BETWEEN 0 AND 9999));
INSERT INTO receipt_sequences SELECT substr(receipt_no,3,6),count(*) FROM receipt_numbers GROUP BY substr(receipt_no,3,6);
CREATE TABLE engineering_areas(seq INT PRIMARY KEY,name VARCHAR(64) UNIQUE NOT NULL);
INSERT INTO engineering_areas VALUES (1,'1區'),(2,'2區'),(3,'3區'),(4,'4區'),(5,'5區'),(6,'6區'),(7,'7區'),(8,'7A區'),(9,'8區'),(10,'MTR'),(11,'EMSD'),(12,'ASD'),(13,'軟件組'),(14,'EV Charge'),(15,'Maintenance-HTCL'),(16,'Project 1(生)'),(17,'Project 1 MTR'),(18,'Project 1(Sam)'),(19,'Project 1(Johnny)'),(20,'Project 1(Roy)'),(21,'Project 1(Eric)'),(22,'Project 2(Joe)'),(23,'Project 1-1541'),(24,'Project 1-1962EM20T'),(25,'Project 1-1105'),(26,'Project 1-2489'),(27,'Project 1-2458'),(28,'Project/Maintenance');
CREATE TABLE imported_documents (
 kind VARCHAR(32) NOT NULL,record_id BIGINT NOT NULL,source_data JSON NOT NULL,actor BIGINT NOT NULL,
 PRIMARY KEY(kind,record_id),FOREIGN KEY(actor) REFERENCES users(id)
);
