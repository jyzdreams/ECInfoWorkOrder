ALTER TABLE calls MODIFY priority ENUM('NORMAL','URGENT','VERY_URGENT') NOT NULL DEFAULT 'NORMAL';
ALTER TABLE tenders ADD bid_date DATE, ADD project_description VARCHAR(2000);
CREATE TABLE tender_schedules(
 id BIGINT AUTO_INCREMENT PRIMARY KEY,tender_id BIGINT NOT NULL,
 first_date DATE NOT NULL,frequency ENUM('ONCE','DAILY','WEEKLY','MONTHLY','BIMONTHLY') NOT NULL,
 end_date DATE NOT NULL, technician_id BIGINT NOT NULL, created_by BIGINT NOT NULL,
 CHECK(end_date>=first_date), UNIQUE(tender_id,first_date,technician_id),
 FOREIGN KEY(tender_id) REFERENCES tenders(id), FOREIGN KEY(technician_id) REFERENCES users(id), FOREIGN KEY(created_by) REFERENCES users(id)
);
ALTER TABLE quotations ADD quote_date DATE, ADD reply_due DATE, ADD project_job_no VARCHAR(64) UNIQUE,
 ADD emsd_ref VARCHAR(100), ADD split_billing BOOLEAN NOT NULL DEFAULT FALSE;
CREATE TABLE quotation_send_logs(
 id BIGINT AUTO_INCREMENT PRIMARY KEY, quotation_id BIGINT NOT NULL,version_id BIGINT NOT NULL,
 channel VARCHAR(20) NOT NULL, recipient VARCHAR(200) NOT NULL,sender_id BIGINT NOT NULL,
 created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 FOREIGN KEY(quotation_id) REFERENCES quotations(id),FOREIGN KEY(version_id) REFERENCES quotation_versions(id),
 FOREIGN KEY(sender_id) REFERENCES users(id), INDEX(quotation_id,id)
);
