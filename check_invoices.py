import json

with open('invoices.json', 'r') as f:
    invoices = json.load(f)
    
print("Current Invoices:")
for inv in invoices:
    print(f"Invoice {inv.get('invoice_number')} - ID: {inv.get('id')} - Status: {inv.get('status')}")
