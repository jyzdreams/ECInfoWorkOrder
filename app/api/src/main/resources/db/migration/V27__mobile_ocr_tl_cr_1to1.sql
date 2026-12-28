ALTER TABLE dispatches ADD confirmed_at DATETIME(3), ADD arrived_at DATETIME(3);
CREATE TABLE mobile_order_claims (
 id BIGINT PRIMARY KEY AUTO_INCREMENT,
 order_id BIGINT NOT NULL, technician_id BIGINT NOT NULL,
 decision ENUM('PENDING','APPROVED','REJECTED') NOT NULL DEFAULT 'PENDING',
 reason VARCHAR(400), reviewed_by BIGINT, created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(order_id,technician_id),
 FOREIGN KEY (order_id) REFERENCES work_orders(id),
 FOREIGN KEY (technician_id) REFERENCES users(id),
 FOREIGN KEY (reviewed_by) REFERENCES users(id)
);
