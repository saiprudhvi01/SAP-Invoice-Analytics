import json

# Load current invoices
with open('invoices.json', 'r') as f:
    invoices = json.load(f)

# Add a new test invoice with PENDING_SYNC status
new_invoice = {
    "invoice_number": "5",
    "vendor_id": "5",
    "date": "2025-11-16",
    "due_date": "2025-12-16",
    "amount": 500.0,
    "tax_amount": 50,
    "currency": "INR",
    "description": "Test invoice for deletion",
    "created_at": "2025-11-16T10:30:00.000000+00:00",
    "status": "PENDING_SYNC",
    "updated_at": "2025-11-16T10:30:00.000000+00:00",
    "id": "4"
}

invoices.append(new_invoice)

# Save back
with open('invoices.json', 'w') as f:
    json.dump(invoices, f, indent=2)

print("Added test invoice #5 with ID '4' in PENDING_SYNC status")
