ALTER TABLE users ADD display_name VARCHAR(80), ADD region_code VARCHAR(40);
INSERT INTO roles(code) VALUES ('TENDER'),('QUOTER'),('SUPERVISOR'),('WAREHOUSE'),('TECHNICIAN'),('FINANCE'),('ADMIN');
INSERT INTO role_permissions SELECT id,'calls.read' FROM roles WHERE code IN ('CS','ADMIN','SUPERVISOR');
INSERT INTO role_permissions SELECT id,'calls.write' FROM roles WHERE code IN ('CS','ADMIN');
INSERT INTO role_permissions SELECT id,'contracts.read' FROM roles WHERE code='ADMIN';

CREATE TABLE calls (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  call_no VARCHAR(128) UNIQUE NOT NULL,
  contract_id BIGINT NOT NULL,
  customer_name_snap VARCHAR(160) NOT NULL,
  address_snap VARCHAR(500),
  contact_snap VARCHAR(100),
  phone_snap VARCHAR(40),
  description TEXT NOT NULL,
  priority ENUM('NORMAL','URGENT') NOT NULL DEFAULT 'NORMAL',
  status ENUM('PENDING_ROUTE','CLOSED_ON_SPOT','ROUTED_QUOTE','ROUTED_DISPATCH') NOT NULL DEFAULT 'PENDING_ROUTE',
  route_type ENUM('CLOSED_ON_SPOT','QUOTE_POOL','DISPATCH'),
  close_result TEXT,
  supervisor_id BIGINT,
  region_code VARCHAR(40),
  created_by BIGINT NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  FOREIGN KEY(contract_id) REFERENCES contracts(id) ON DELETE RESTRICT,
  FOREIGN KEY(supervisor_id) REFERENCES users(id),
  FOREIGN KEY(created_by) REFERENCES users(id),
  INDEX(contract_id,created_at), INDEX(status,priority,created_at), INDEX(region_code,id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE idempotency_keys (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT NOT NULL,
  action VARCHAR(32) NOT NULL,
  idem_key VARBINARY(256) NOT NULL,
  request_hash CHAR(64) NOT NULL,
  response_json JSON,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE(user_id,action,idem_key),
  FOREIGN KEY(user_id) REFERENCES users(id)
) ENGINE=InnoDB;
