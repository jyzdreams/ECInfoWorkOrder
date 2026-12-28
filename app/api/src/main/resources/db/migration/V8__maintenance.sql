-- [F25~F28] V5 已预留工单组合号和服务单期次，沿用原字段。
ALTER TABLE work_orders ADD INDEX(group_id,order_type);
CREATE TABLE maintenance_plans (
 id BIGINT AUTO_INCREMENT PRIMARY KEY, plan_no VARCHAR(128) NOT NULL UNIQUE,
 contract_id BIGINT NOT NULL, work_order_id BIGINT NOT NULL UNIQUE,
 start_date DATE NOT NULL, end_date DATE NOT NULL, total_visits INT NOT NULL,
 cycle_description VARCHAR(200) NOT NULL, group_id VARCHAR(64) UNIQUE,
 status ENUM('ACTIVE','COMPLETED','EXPIRED_INCOMPLETE') NOT NULL DEFAULT 'ACTIVE',
 created_by BIGINT NOT NULL, created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 CHECK(start_date<=end_date AND total_visits>0), INDEX(end_date,status),
 FOREIGN KEY(contract_id) REFERENCES contracts(id) ON DELETE RESTRICT,
 FOREIGN KEY(work_order_id) REFERENCES work_orders(id) ON DELETE RESTRICT,
 FOREIGN KEY(created_by) REFERENCES users(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE plan_visits (
 id BIGINT AUTO_INCREMENT PRIMARY KEY, plan_id BIGINT NOT NULL, visit_no INT NOT NULL,
 scheduled_date DATE NOT NULL, work_order_id BIGINT NOT NULL,
 dispatch_id BIGINT UNIQUE, service_report_id BIGINT UNIQUE,
 status ENUM('PLANNED','DISPATCHED','DONE') NOT NULL DEFAULT 'PLANNED',
 UNIQUE(plan_id,visit_no), INDEX(scheduled_date,status),
 FOREIGN KEY(plan_id) REFERENCES maintenance_plans(id) ON DELETE RESTRICT,
 FOREIGN KEY(work_order_id) REFERENCES work_orders(id) ON DELETE RESTRICT,
 FOREIGN KEY(dispatch_id) REFERENCES dispatches(id) ON DELETE RESTRICT,
 FOREIGN KEY(service_report_id) REFERENCES service_reports(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
ALTER TABLE dispatches ADD visit_id BIGINT,
 ADD FOREIGN KEY(visit_id) REFERENCES plan_visits(id) ON DELETE RESTRICT;
ALTER TABLE service_reports ADD UNIQUE(visit_id),
 ADD FOREIGN KEY(visit_id) REFERENCES plan_visits(id) ON DELETE RESTRICT;
INSERT INTO role_permissions SELECT id,'maintenance.read' FROM roles WHERE code IN ('SUPERVISOR','ADMIN','FINANCE');
INSERT INTO role_permissions SELECT id,'maintenance.write' FROM roles WHERE code IN ('SUPERVISOR','ADMIN');
