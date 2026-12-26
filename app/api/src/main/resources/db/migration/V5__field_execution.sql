-- [F14~F15/门禁5] 派工允许预排，受阻历史独立保存。
CREATE TABLE work_orders (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  order_no VARCHAR(128) NOT NULL UNIQUE, contract_id BIGINT NOT NULL,
  call_id BIGINT, mr_id BIGINT, parent_order_id BIGINT,
  order_type ENUM('INSPECTION','P_NORMAL','P_INSTANT','CM','M') NOT NULL,
  group_id VARCHAR(64), region_code VARCHAR(40), created_by BIGINT NOT NULL,
  status VARCHAR(32) NOT NULL CHECK(status IN ('SCHEDULED','IN_PROGRESS','BLOCKED_REQUEUE','COMPLETED')),
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3), INDEX(status,contract_id), INDEX(mr_id), INDEX(call_id),
  FOREIGN KEY(contract_id) REFERENCES contracts(id) ON DELETE RESTRICT,
  FOREIGN KEY(call_id) REFERENCES calls(id) ON DELETE RESTRICT,
  FOREIGN KEY(mr_id) REFERENCES material_requests(id) ON DELETE RESTRICT,
  FOREIGN KEY(parent_order_id) REFERENCES work_orders(id) ON DELETE RESTRICT,
  FOREIGN KEY(created_by) REFERENCES users(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE dispatches (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  order_id BIGINT NOT NULL, stage_id BIGINT, technician_id BIGINT NOT NULL, supervisor_id BIGINT NOT NULL,
  start_at DATETIME(3) NOT NULL, end_at DATETIME(3) NOT NULL, blocked_reason TEXT,
  status VARCHAR(32) NOT NULL CHECK(status IN ('ASSIGNED','STARTED','BLOCKED_REQUEUE','SUBMITTED')),
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3), INDEX(technician_id,start_at), CHECK(end_at > start_at),
  FOREIGN KEY(order_id) REFERENCES work_orders(id) ON DELETE RESTRICT,
  FOREIGN KEY(stage_id) REFERENCES work_stages(id) ON DELETE RESTRICT,
  FOREIGN KEY(technician_id) REFERENCES users(id) ON DELETE RESTRICT,
  FOREIGN KEY(supervisor_id) REFERENCES users(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE service_reports (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  dispatch_id BIGINT NOT NULL UNIQUE, visit_id BIGINT, report_type VARCHAR(32) NOT NULL, need_quote BOOLEAN NOT NULL DEFAULT FALSE, quote_items_json JSON,
  content_json JSON NOT NULL, signature_file_id BIGINT, missing_signature BOOLEAN NOT NULL DEFAULT FALSE,
  missing_reason VARCHAR(500), submitted_by BIGINT NOT NULL, submitted_at DATETIME(3) NOT NULL,
  FOREIGN KEY(dispatch_id) REFERENCES dispatches(id) ON DELETE RESTRICT,
  FOREIGN KEY(signature_file_id) REFERENCES files(id) ON DELETE RESTRICT,
  FOREIGN KEY(submitted_by) REFERENCES users(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE completion_papers (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  order_id BIGINT NOT NULL UNIQUE,
  content_json JSON NOT NULL, signature_file_id BIGINT, missing_signature BOOLEAN NOT NULL DEFAULT FALSE,
  missing_reason VARCHAR(500), submitted_by BIGINT NOT NULL, submitted_at DATETIME(3) NOT NULL,
  FOREIGN KEY(order_id) REFERENCES work_orders(id) ON DELETE RESTRICT,
  FOREIGN KEY(signature_file_id) REFERENCES files(id) ON DELETE RESTRICT,
  FOREIGN KEY(submitted_by) REFERENCES users(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE travel_expenses (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  order_id BIGINT NOT NULL, prev_id BIGINT, transport_mode ENUM('MTR','BUS','TAXI','VAN','OTHER') NOT NULL,
  amount DECIMAL(18,2) NOT NULL, receipt_file_id BIGINT, remark VARCHAR(500), created_by BIGINT NOT NULL,
  CHECK(transport_mode <> 'TAXI' OR receipt_file_id IS NOT NULL), created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  FOREIGN KEY(order_id) REFERENCES work_orders(id) ON DELETE RESTRICT,
  FOREIGN KEY(prev_id) REFERENCES travel_expenses(id) ON DELETE RESTRICT,
  FOREIGN KEY(receipt_file_id) REFERENCES files(id) ON DELETE RESTRICT,
  FOREIGN KEY(created_by) REFERENCES users(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT INTO role_permissions SELECT id,'dispatch.read' FROM roles WHERE code IN ('SUPERVISOR','ADMIN','WAREHOUSE','FINANCE','CS');
INSERT INTO role_permissions SELECT id,'dispatch.write' FROM roles WHERE code IN ('SUPERVISOR','ADMIN');
INSERT INTO role_permissions SELECT id,'field.execute' FROM roles WHERE code IN ('TECHNICIAN','ADMIN');
-- [F14~F15/门禁5] 查约不授予独立客户目录读取权限。
INSERT INTO role_permissions SELECT role_id,'contracts.search' FROM role_permissions WHERE permission='contracts.read';
INSERT INTO role_permissions SELECT id,'contracts.search' FROM roles WHERE code='TECHNICIAN';
