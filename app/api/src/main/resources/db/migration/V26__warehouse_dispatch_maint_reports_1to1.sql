ALTER TABLE users ADD technician_skills VARCHAR(200), ADD leave_until DATE;
CREATE TABLE field_report_send_logs (
 id BIGINT PRIMARY KEY AUTO_INCREMENT,
 entity ENUM('service_reports','completion_papers') NOT NULL,
 report_id BIGINT NOT NULL,
 channel ENUM('EMAIL','WHATSAPP') NOT NULL,
 recipient VARCHAR(254) NOT NULL,
 actor BIGINT NOT NULL,
 sent_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 remark VARCHAR(500),
 FOREIGN KEY(actor) REFERENCES users(id),
 INDEX(entity,report_id,id)
);
ALTER TABLE work_orders ADD direct_priority ENUM('NORMAL','HIGH','URGENT');
