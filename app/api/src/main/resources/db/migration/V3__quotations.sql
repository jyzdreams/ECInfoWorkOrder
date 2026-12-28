-- [F05~F08/门禁3] 接受版与成交版独立记录，复合外键禁止串单。
CREATE TABLE quotations (
 id BIGINT AUTO_INCREMENT PRIMARY KEY,
 quote_no VARCHAR(128) NOT NULL UNIQUE,
 contract_id BIGINT NOT NULL,
 source_type ENUM('CALL','SR','TENDER','DIRECT') NOT NULL,
 source_call_id BIGINT UNIQUE, source_sr_id BIGINT, source_tender_id BIGINT,
 category ENUM('P','M','MP') NOT NULL DEFAULT 'P',
 status VARCHAR(32) NOT NULL DEFAULT 'OPEN_POOL' CHECK(status IN ('OPEN_POOL','IN_PROGRESS','CLIENT_ACCEPTED','WON','LOST_CLOSED')),
 owner_id BIGINT, claimed_at DATETIME(3), accepted_version_id BIGINT, won_version_id BIGINT,
 reject_reason VARCHAR(500),
 created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
 FOREIGN KEY(contract_id) REFERENCES contracts(id) ON DELETE RESTRICT,
 FOREIGN KEY(source_call_id) REFERENCES calls(id),
 FOREIGN KEY(owner_id) REFERENCES users(id),
 UNIQUE(id,won_version_id), INDEX(status,created_at), INDEX(owner_id,status)
);
CREATE TABLE quotation_versions (
 id BIGINT AUTO_INCREMENT PRIMARY KEY, quotation_id BIGINT NOT NULL, version_no INT NOT NULL,
 items_json JSON NOT NULL, subtotal DECIMAL(18,2) NOT NULL, discount DECIMAL(18,2) NOT NULL,
 total_amount DECIMAL(18,2) NOT NULL, remark TEXT, created_by BIGINT NOT NULL,
 created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 UNIQUE(quotation_id,version_no), UNIQUE(quotation_id,id),
 FOREIGN KEY(quotation_id) REFERENCES quotations(id), FOREIGN KEY(created_by) REFERENCES users(id)
);
ALTER TABLE quotations
 ADD FOREIGN KEY(id,accepted_version_id) REFERENCES quotation_versions(quotation_id,id),
 ADD FOREIGN KEY(id,won_version_id) REFERENCES quotation_versions(quotation_id,id);
CREATE TABLE files (
 id BIGINT AUTO_INCREMENT PRIMARY KEY, storage_key VARCHAR(128) UNIQUE NOT NULL,
 original_name VARCHAR(255) NOT NULL, mime_type VARCHAR(100) NOT NULL,
 size_bytes BIGINT NOT NULL, sha256 CHAR(64) NOT NULL, uploaded_by BIGINT NOT NULL,
 created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 FOREIGN KEY(uploaded_by) REFERENCES users(id)
);
CREATE TABLE file_links (
 id BIGINT AUTO_INCREMENT PRIMARY KEY, entity_type VARCHAR(64) NOT NULL, entity_id BIGINT NOT NULL,
 category VARCHAR(64) NOT NULL, file_id BIGINT NOT NULL,
 created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 UNIQUE(entity_type,entity_id,file_id), FOREIGN KEY(file_id) REFERENCES files(id)
);
CREATE TABLE material_requests (
 id BIGINT AUTO_INCREMENT PRIMARY KEY, mr_no VARCHAR(128) NOT NULL UNIQUE,
 quotation_id BIGINT UNIQUE, won_version_id BIGINT, tender_id BIGINT UNIQUE,
 status VARCHAR(32) NOT NULL DEFAULT 'PENDING_CHECK', created_by BIGINT NOT NULL,
 created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), INDEX(status,created_at),
 FOREIGN KEY(quotation_id) REFERENCES quotations(id),
 FOREIGN KEY(won_version_id) REFERENCES quotation_versions(id),
 FOREIGN KEY(quotation_id,won_version_id) REFERENCES quotations(id,won_version_id),
 FOREIGN KEY(created_by) REFERENCES users(id)
);
CREATE TABLE work_stages (
 id BIGINT AUTO_INCREMENT PRIMARY KEY, mr_id BIGINT NOT NULL, seq INT NOT NULL,
 name VARCHAR(120) NOT NULL, status VARCHAR(32) NOT NULL DEFAULT 'PLANNED',
 UNIQUE(mr_id,seq), FOREIGN KEY(mr_id) REFERENCES material_requests(id)
);
INSERT INTO role_permissions SELECT id,'quotes.read' FROM roles WHERE code IN ('QUOTER','ADMIN','CS','SUPERVISOR','WAREHOUSE','FINANCE');
INSERT INTO role_permissions SELECT id,'quotes.write' FROM roles WHERE code IN ('QUOTER','ADMIN');
