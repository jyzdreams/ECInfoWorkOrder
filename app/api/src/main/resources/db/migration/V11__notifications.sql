-- [PR13] 每个收件人独立一行，已读状态不在岗位间共享。
CREATE TABLE notifications(
 id BIGINT AUTO_INCREMENT PRIMARY KEY, recipient_user_id BIGINT NOT NULL,recipient_role VARCHAR(40),
 event_type VARCHAR(40) NOT NULL,title VARCHAR(128) NOT NULL,body VARCHAR(500) NOT NULL,
 target_module VARCHAR(32) NOT NULL,target_id BIGINT NOT NULL,is_read BOOLEAN NOT NULL DEFAULT FALSE,
 created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 FOREIGN KEY(recipient_user_id) REFERENCES users(id), INDEX(recipient_user_id,is_read,id), INDEX(recipient_user_id,id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
INSERT IGNORE INTO role_permissions SELECT id,'contracts.read' FROM roles WHERE code IN ('CS','ADMIN','TENDER','QUOTER','SUPERVISOR','WAREHOUSE','FINANCE');
INSERT IGNORE INTO role_permissions SELECT role_id,'contracts.search' FROM role_permissions WHERE permission='contracts.read';
