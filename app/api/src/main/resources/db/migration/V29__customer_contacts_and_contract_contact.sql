CREATE TABLE customer_contacts (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  customer_id BIGINT NOT NULL,
  name VARCHAR(100),
  phone VARCHAR(40),
  whatsapp VARCHAR(40),
  email VARCHAR(160),
  position_title VARCHAR(100),
  notes VARCHAR(500),
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  default_slot TINYINT GENERATED ALWAYS AS (CASE WHEN is_default THEN 1 ELSE NULL END) STORED,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_customer_contacts_default (customer_id, default_slot),
  KEY idx_customer_contacts_customer (customer_id, id),
  CONSTRAINT fk_customer_contacts_customer FOREIGN KEY (customer_id)
    REFERENCES customers(id) ON DELETE CASCADE
) ENGINE=InnoDB;

INSERT INTO customer_contacts
  (customer_id, name, phone, whatsapp, email, position_title, is_default)
SELECT c.id, jt.name, jt.phone, jt.whatsapp, jt.email, jt.position_title,
       (COALESCE(jt.is_default, FALSE) AND jt.contact_rank = 1)
FROM (
  SELECT raw_contacts.*,
         ROW_NUMBER() OVER (
           PARTITION BY raw_contacts.customer_id
           ORDER BY COALESCE(raw_contacts.is_default, FALSE) DESC, raw_contacts.ordinality
         ) contact_rank
  FROM (
    SELECT c.id customer_id, parsed.*
    FROM customers c
    JOIN JSON_TABLE(
      COALESCE(c.contacts_json, JSON_ARRAY()),
      '$[*]' COLUMNS (
        ordinality FOR ORDINALITY,
        name VARCHAR(100) PATH '$.name' NULL ON EMPTY NULL ON ERROR,
        phone VARCHAR(40) PATH '$.phone' NULL ON EMPTY NULL ON ERROR,
        whatsapp VARCHAR(40) PATH '$.whatsapp' NULL ON EMPTY NULL ON ERROR,
        email VARCHAR(160) PATH '$.email' NULL ON EMPTY NULL ON ERROR,
        position_title VARCHAR(100) PATH '$.position' NULL ON EMPTY NULL ON ERROR,
        is_default BOOLEAN PATH '$.primary' NULL ON EMPTY NULL ON ERROR
      )
    ) parsed
    WHERE COALESCE(parsed.name, parsed.phone, parsed.whatsapp, parsed.email) IS NOT NULL
  ) raw_contacts
) jt
JOIN customers c ON c.id = jt.customer_id;

INSERT INTO customer_contacts (customer_id, name, phone, whatsapp, email, is_default)
SELECT c.id, c.contact, c.phone, c.whatsapp, c.email, TRUE
FROM customers c
WHERE COALESCE(c.contact, c.phone, c.whatsapp, c.email) IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM customer_contacts cc WHERE cc.customer_id = c.id AND cc.is_default = TRUE
  );

ALTER TABLE contracts
  ADD COLUMN contact_id BIGINT NULL AFTER customer_id,
  ADD KEY idx_contracts_contact (contact_id),
  ADD CONSTRAINT fk_contracts_contact FOREIGN KEY (contact_id)
    REFERENCES customer_contacts(id) ON DELETE SET NULL;
