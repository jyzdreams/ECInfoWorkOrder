ALTER TABLE users ADD enabled BOOLEAN NOT NULL DEFAULT TRUE, ADD auth_version INT NOT NULL DEFAULT 0;
INSERT INTO role_permissions SELECT id,'admin.manage' FROM roles WHERE code='ADMIN';
CREATE TABLE permission_catalog(permission VARCHAR(64) PRIMARY KEY)
 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
INSERT INTO permission_catalog SELECT DISTINCT permission FROM role_permissions;
CREATE TABLE sys_dicts (
 id BIGINT PRIMARY KEY AUTO_INCREMENT, category VARCHAR(40) NOT NULL,item_code VARCHAR(60) NOT NULL,
 name_cn VARCHAR(100) NOT NULL,name_hk VARCHAR(100) NOT NULL,sort_order INT NOT NULL DEFAULT 0,
 enabled BOOLEAN NOT NULL DEFAULT TRUE, UNIQUE(category,item_code)
) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
INSERT INTO sys_dicts(category,item_code,name_cn,name_hk,sort_order) VALUES
('REGION','HK','港岛','港島',10),('REGION','KLN','九龙','九龍',20),('REGION','NT','新界','新界',30),
('CUSTOMER','GOVERNMENT','政府','政府',10),('CUSTOMER','PRIVATE','私人','私人',20),
('CHANNEL','PHONE','电话','電話',10),('CHANNEL','EMAIL','电邮','電郵',20),
('CALL_TYPE','REPAIR','维修','維修',10),('CALL_TYPE','CM','紧急维修','緊急維修',20),('CALL_TYPE','INQUIRY','咨询','諮詢',30),('CALL_TYPE','COMPLAINT','投诉','投訴',40),('CALL_TYPE','OTHER','其他','其他',50),('CHANNEL','WHATSAPP','WhatsApp','WhatsApp',30),('CHANNEL','OTHER','其他','其他',40),
('SYSTEM','CCTV','闭路电视','閉路電視',10),('SYSTEM','ACCESS','门禁','門禁',20),
('PURPOSE','REPAIR','维修','維修',10),('PURPOSE','CHECK','检查','檢查',20),
('TRANSPORT','MTR','港铁','港鐵',10),('TRANSPORT','BUS','巴士','巴士',20),
('TRANSPORT','TAXI','出租车','的士',30),('TRANSPORT','VAN','客货车','客貨車',40),('TRANSPORT','OTHER','其他','其他',50),
('TERMS','NET30','30天','30天',10),('TERMS','COD','货到付款','貨到付款',20),
('PAYMENT','CASH','现金','現金',10),('PAYMENT','FPS','转数快','轉數快',20),('PAYMENT','TRANSFER','转账','轉賬',30);
