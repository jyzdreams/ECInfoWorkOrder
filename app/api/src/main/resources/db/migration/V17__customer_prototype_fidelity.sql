INSERT IGNORE INTO role_permissions SELECT id,'contracts.write' FROM roles WHERE code='ADMIN';
ALTER TABLE customers
 MODIFY region VARCHAR(32), MODIFY grade VARCHAR(16) DEFAULT 'B',
 ADD business_category VARCHAR(8), ADD peachtree_id VARCHAR(64),
 ADD gov_prefix VARCHAR(16), ADD gov_contract_no VARCHAR(80),
 ADD building_address VARCHAR(300), ADD whatsapp VARCHAR(40), ADD email VARCHAR(160),
 ADD contract_area_code VARCHAR(32), ADD created_by BIGINT,
 ADD created_at TIMESTAMP NULL DEFAULT NULL;
ALTER TABLE customers MODIFY created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP;
CREATE TABLE ec_contract_sequences (yr CHAR(2) PRIMARY KEY, last_no INT NOT NULL) ENGINE=InnoDB;
INSERT IGNORE INTO sys_dicts(category,item_code,name_cn,name_hk,sort_order)
SELECT 'REGION',concat('AREA',n),concat(n,'区'),concat(n,'區'),n
FROM (SELECT 1 n UNION SELECT 2 UNION SELECT 3 UNION SELECT 4 UNION SELECT 5 UNION SELECT 6 UNION SELECT 7 UNION SELECT 8) areas;
