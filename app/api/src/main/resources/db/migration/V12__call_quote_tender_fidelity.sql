ALTER TABLE calls ADD channel VARCHAR(24) DEFAULT 'PHONE', ADD call_type VARCHAR(40) DEFAULT 'REPAIR';
ALTER TABLE quotations
  ADD service_every_months INT, ADD contract_start DATE, ADD contract_end DATE,
  ADD customer_accepted_at DATE, ADD acceptance_note VARCHAR(500), ADD customer_po_no VARCHAR(128);
ALTER TABLE tenders ADD tender_amount DECIMAL(18,2), ADD submission_note VARCHAR(500);
