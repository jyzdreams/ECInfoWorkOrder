-- [F09~F11/门禁5] 沿用 V3 的 MR 与阶段，预建显式放行、领退表。
CREATE TABLE mr_lines (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  mr_id BIGINT NOT NULL,
  stage_id BIGINT NOT NULL,
  sku_code VARCHAR(80) NOT NULL,
  item_name VARCHAR(200) NOT NULL,
  model VARCHAR(120),
  required_qty DECIMAL(18,3) NOT NULL,
  FOREIGN KEY(mr_id) REFERENCES material_requests(id) ON DELETE RESTRICT,
  FOREIGN KEY(stage_id) REFERENCES work_stages(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE stock_balances (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  warehouse_code VARCHAR(80) NOT NULL,
  sku_code VARCHAR(80) NOT NULL,
  item_name VARCHAR(200) NOT NULL,
  on_hand_qty DECIMAL(18,3) NOT NULL,
  reserved_qty DECIMAL(18,3) NOT NULL DEFAULT 0,
  UNIQUE(warehouse_code,sku_code), CHECK(reserved_qty >= 0 AND reserved_qty <= on_hand_qty)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE stock_reservations (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  balance_id BIGINT NOT NULL,
  mr_line_id BIGINT NOT NULL,
  qty DECIMAL(18,3) NOT NULL,
  created_by BIGINT NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  FOREIGN KEY(balance_id) REFERENCES stock_balances(id) ON DELETE RESTRICT,
  FOREIGN KEY(mr_line_id) REFERENCES mr_lines(id) ON DELETE RESTRICT,
  FOREIGN KEY(created_by) REFERENCES users(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE purchase_orders (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  po_no VARCHAR(128) NOT NULL,
  mr_id BIGINT NOT NULL,
  supplier_name VARCHAR(200) NOT NULL,
  client_po_ref VARCHAR(128),
  status VARCHAR(32) NOT NULL,
  created_by BIGINT NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE(po_no), INDEX(mr_id,status), CHECK(status IN ('PENDING_ARRIVAL','PARTIAL_LOCKED','COMPLETED')),
  FOREIGN KEY(mr_id) REFERENCES material_requests(id) ON DELETE RESTRICT,
  FOREIGN KEY(created_by) REFERENCES users(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE po_lines (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  po_id BIGINT NOT NULL,
  mr_line_id BIGINT NOT NULL,
  ordered_qty DECIMAL(18,3) NOT NULL,
  received_qty DECIMAL(18,3) NOT NULL DEFAULT 0,
  UNIQUE(po_id,mr_line_id), CHECK(received_qty BETWEEN 0 AND ordered_qty),
  FOREIGN KEY(po_id) REFERENCES purchase_orders(id) ON DELETE RESTRICT,
  FOREIGN KEY(mr_line_id) REFERENCES mr_lines(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE po_receipts (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  po_line_id BIGINT NOT NULL,
  received_qty DECIMAL(18,3) NOT NULL,
  received_by BIGINT NOT NULL,
  received_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  FOREIGN KEY(po_line_id) REFERENCES po_lines(id) ON DELETE RESTRICT,
  FOREIGN KEY(received_by) REFERENCES users(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE material_releases (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  stage_id BIGINT NOT NULL,
  batch_no VARCHAR(128) NOT NULL,
  released_by BIGINT NOT NULL,
  released_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE(stage_id,batch_no),
  FOREIGN KEY(stage_id) REFERENCES work_stages(id) ON DELETE RESTRICT,
  FOREIGN KEY(released_by) REFERENCES users(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE release_lines (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  release_id BIGINT NOT NULL,
  mr_line_id BIGINT NOT NULL,
  source_type ENUM('STOCK','PO') NOT NULL,
  source_id BIGINT NOT NULL,
  released_qty DECIMAL(18,3) NOT NULL,
  FOREIGN KEY(release_id) REFERENCES material_releases(id) ON DELETE RESTRICT,
  FOREIGN KEY(mr_line_id) REFERENCES mr_lines(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE material_issues (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  release_line_id BIGINT NOT NULL,
  issued_qty DECIMAL(18,3) NOT NULL,
  issued_to BIGINT NOT NULL,
  issued_by BIGINT NOT NULL,
  issued_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  FOREIGN KEY(release_line_id) REFERENCES release_lines(id) ON DELETE RESTRICT,
  FOREIGN KEY(issued_to) REFERENCES users(id) ON DELETE RESTRICT,
  FOREIGN KEY(issued_by) REFERENCES users(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE material_returns (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  issue_id BIGINT NOT NULL,
  returned_qty DECIMAL(18,3) NOT NULL,
  returned_by BIGINT NOT NULL,
  returned_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  FOREIGN KEY(issue_id) REFERENCES material_issues(id) ON DELETE RESTRICT,
  FOREIGN KEY(returned_by) REFERENCES users(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT INTO role_permissions SELECT id,'warehouse.read' FROM roles WHERE code IN ('WAREHOUSE','ADMIN','SUPERVISOR','QUOTER','FINANCE');
INSERT INTO role_permissions SELECT id,'warehouse.write' FROM roles WHERE code IN ('WAREHOUSE','ADMIN');
INSERT INTO role_permissions SELECT id,'warehouse.release' FROM roles WHERE code IN ('WAREHOUSE','ADMIN');
INSERT INTO role_permissions SELECT id,'warehouse.issue' FROM roles WHERE code IN ('WAREHOUSE','ADMIN');

-- [F10] 每日单号分配与采购单同事务提交。
CREATE TABLE po_sequences (
  prefix VARCHAR(12) PRIMARY KEY,
  last_number INT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
