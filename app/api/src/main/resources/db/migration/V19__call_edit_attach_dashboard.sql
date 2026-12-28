ALTER TABLE calls ADD call_code VARCHAR(64), ADD j_number VARCHAR(80),
 MODIFY status ENUM('PENDING_ROUTE','CLOSED_ON_SPOT','ROUTED_QUOTE','ROUTED_DISPATCH','CANCELLED') NOT NULL DEFAULT 'PENDING_ROUTE';
ALTER TABLE quotations ADD call_summary TEXT;
INSERT INTO sys_dicts(category,item_code,name_cn,name_hk,sort_order)
VALUES ('CALL_TYPE','M','M','M',60),('CALL_TYPE','P','P','P',70),('CALL_TYPE','M+P','M+P','M+P',80);
