import requests
import json
from datetime import datetime, timedelta

# Base URL for the API
BASE_URL = "http://localhost:5000/api"

def print_response(response):
    """Print the response in a readable format."""
    print(f"Status Code: {response.status_code}")
    try:
        print(json.dumps(response.json(), indent=2))
    except:
        print(response.text)
    print("-" * 50)

def test_health_check():
    """Test the health check endpoint."""
    print("Testing health check...")
    response = requests.get(f"{BASE_URL}/health")
    print_response(response)

def test_create_invoice():
    """Test creating a new invoice."""
    print("Testing invoice creation...")
    
    # Test data
    invoice_data = {
        "invoice_number": f"INV-{datetime.now().strftime('%Y%m%d%H%M%S')}",
        "vendor_id": "VENDOR123",
        "date": (datetime.now() - timedelta(days=7)).strftime("%Y-%m-%d"),
        "amount": 1000.50,
        "currency": "INR",
        "description": "Monthly service fee"
    }
    
    # Test valid invoice
    print("Creating valid invoice:")
    response = requests.post(f"{BASE_URL}/invoices", json=invoice_data)
    print_response(response)
    
    # Test duplicate invoice
    print("Testing duplicate invoice:")
    response = requests.post(f"{BASE_URL}/invoices", json=invoice_data)
    print_response(response)
    
    # Test invalid invoice (missing required field)
    print("Testing invalid invoice (missing amount):")
    invalid_data = invoice_data.copy()
    del invalid_data["amount"]
    response = requests.post(f"{BASE_URL}/invoices", json=invalid_data)
    print_response(response)
    
    # Test invoice with unsupported currency
    print("Testing unsupported currency:")
    invalid_currency = invoice_data.copy()
    invalid_currency["invoice_number"] = f"INV-{datetime.now().strftime('%Y%m%d%H%M%S')}"
    invalid_currency["currency"] = "EUR"
    response = requests.post(f"{BASE_URL}/invoices", json=invalid_currency)
    print_response(response)
    
    # Test high amount without tax
    print("Testing high amount without tax:")
    high_amount = invoice_data.copy()
    high_amount["invoice_number"] = f"INV-{datetime.now().strftime('%Y%m%d%H%M%S')}"
    high_amount["amount"] = 60000
    response = requests.post(f"{BASE_URL}/invoices", json=high_amount)
    print_response(response)

def test_list_invoices():
    """Test listing invoices."""
    print("Testing invoice listing...")
    
    # List all invoices
    print("All invoices:")
    response = requests.get(f"{BASE_URL}/invoices")
    print_response(response)
    
    # List pending invoices
    print("Pending invoices:")
    response = requests.get(f"{BASE_URL}/invoices?status=PENDING_SYNC")
    print_response(response)

def test_sync_invoices():
    """Test syncing invoices with SAP."""
    print("Testing invoice synchronization...")
    
    # Sync invoices
    print("Syncing invoices:")
    response = requests.post(f"{BASE_URL}/sync")
    print_response(response)
    
    # List synced invoices
    print("Synced invoices:")
    response = requests.get(f"{BASE_URL}/invoices?status=SYNCED")
    print_response(response)

if __name__ == "__main__":
    print("Starting API tests...\n")
    
    # Run tests
    test_health_check()
    test_create_invoice()
    test_list_invoices()
    test_sync_invoices()
    
    print("\nAll tests completed!")
