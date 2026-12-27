CREATE INDEX idx_invoice_period ON invoices(period_id);
ALTER TABLE invoices DROP INDEX period_id;
ALTER TABLE billing_profiles
  ADD billing_address VARCHAR(300),
  ADD recipient VARCHAR(120),
  ADD delivery_method VARCHAR(64);

CREATE VIEW active_period_invoices AS
SELECT i.period_id, i.id, i.invoice_no, i.amount - COALESCE(r.reversed,0) AS net
FROM invoices i LEFT JOIN finance_offsets r ON r.target_type='INVOICE' AND r.target_id=i.id
WHERE i.period_id IS NOT NULL AND i.amount > COALESCE(r.reversed,0);
