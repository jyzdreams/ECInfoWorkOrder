-- [F21] 现场收款随签交后的服务单只读保存。
ALTER TABLE service_reports
 ADD paid_on_site BOOLEAN NOT NULL DEFAULT FALSE,
 ADD payment_amount DECIMAL(18,2), ADD payment_method ENUM('CASH','TRANSFER','CHEQUE','OTHER'),
 ADD payment_note VARCHAR(500), ADD payment_file_id BIGINT,
 ADD FOREIGN KEY(payment_file_id) REFERENCES files(id) ON DELETE RESTRICT,
 ADD CHECK ((paid_on_site=1 AND report_type='P_INSTANT' AND payment_amount IS NOT NULL AND payment_amount>0 AND payment_method IS NOT NULL)
 OR (paid_on_site=0 AND payment_amount IS NULL AND payment_method IS NULL AND payment_note IS NULL AND payment_file_id IS NULL));

-- [F22] 独立归档，不能进入接受、中单及材料单链路。
CREATE TABLE instant_quotes (
 id BIGINT AUTO_INCREMENT PRIMARY KEY, report_id BIGINT NOT NULL UNIQUE,
 quote_no VARCHAR(128) UNIQUE NOT NULL, amount DECIMAL(18,2) NOT NULL CHECK(amount>0),
 description VARCHAR(1000) NOT NULL, created_by BIGINT NOT NULL,
 created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 FOREIGN KEY(report_id) REFERENCES service_reports(id) ON DELETE RESTRICT,
 FOREIGN KEY(created_by) REFERENCES users(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- [F23~F24] 紧急直派的现场问题与标识。
ALTER TABLE work_orders ADD problem VARCHAR(1000), ADD urgent BOOLEAN NOT NULL DEFAULT FALSE;
