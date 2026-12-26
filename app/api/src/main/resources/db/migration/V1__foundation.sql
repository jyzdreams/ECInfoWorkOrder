CREATE TABLE roles (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(40) UNIQUE NOT NULL
) ENGINE=InnoDB;

CREATE TABLE users (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  login VARCHAR(80) UNIQUE NOT NULL,
  password_hash VARCHAR(100) NOT NULL
) ENGINE=InnoDB;

CREATE TABLE user_roles (
  user_id BIGINT NOT NULL,
  role_id BIGINT NOT NULL,
  PRIMARY KEY(user_id, role_id),
  FOREIGN KEY(user_id) REFERENCES users(id),
  FOREIGN KEY(role_id) REFERENCES roles(id)
) ENGINE=InnoDB;

CREATE TABLE role_permissions (
  role_id BIGINT NOT NULL,
  permission VARCHAR(64) NOT NULL,
  PRIMARY KEY(role_id, permission),
  FOREIGN KEY(role_id) REFERENCES roles(id)
) ENGINE=InnoDB;

INSERT INTO roles(code) VALUES ('CS');
INSERT INTO role_permissions SELECT id, 'contracts.read' FROM roles WHERE code='CS';
INSERT INTO role_permissions SELECT id, 'contracts.write' FROM roles WHERE code='CS';

CREATE TABLE audit_logs (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT NOT NULL,
  action VARCHAR(32) NOT NULL,
  entity VARCHAR(32) NOT NULL,
  entity_id BIGINT NOT NULL,
  before_data JSON,
  after_data JSON,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX(entity, entity_id, created_at),
  FOREIGN KEY(user_id) REFERENCES users(id)
) ENGINE=InnoDB;

CREATE TABLE customers (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(160) NOT NULL,
  contact VARCHAR(100),
  phone VARCHAR(40),
  address VARCHAR(500),
  INDEX(name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE contracts (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  customer_id BIGINT NOT NULL,
  contract_no VARCHAR(128) NOT NULL,
  eca_code VARCHAR(128),
  legacy_no VARCHAR(128),
  FOREIGN KEY(customer_id) REFERENCES customers(id) ON DELETE RESTRICT,
  INDEX(customer_id,id), INDEX(contract_no), INDEX(eca_code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE policy_versions (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(64) NOT NULL,
  version_no INT NOT NULL,
  parameters JSON NOT NULL,
  scope_code VARCHAR(100) NOT NULL,
  effective_at DATETIME(3),
  approved_by BIGINT,
  receipt_key VARCHAR(512),
  UNIQUE(code,version_no),
  FOREIGN KEY(approved_by) REFERENCES users(id)
) ENGINE=InnoDB;
