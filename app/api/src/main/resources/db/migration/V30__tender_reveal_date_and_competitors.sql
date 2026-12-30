ALTER TABLE tenders ADD reveal_date DATE NULL,
  ADD competitor_count INT NULL CHECK (competitor_count >= 0);

-- Service-only wins have no material request to carry the quotation link.
ALTER TABLE work_orders ADD quotation_id BIGINT NULL UNIQUE,
  ADD FOREIGN KEY (quotation_id) REFERENCES quotations(id);
