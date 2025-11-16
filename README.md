# SAP Invoice Sync Simulator

A Flask-based system that simulates the synchronization of invoice data from a vendor portal to SAP.

## Features

- RESTful API for invoice submission and management
- Validation and transformation of invoice data
- Simulated SAP synchronization
- Error logging and handling
- Support for multiple currencies (INR, USD)
- Tax validation rules
- Duplicate detection

## Setup

1. **Prerequisites**
   - Python 3.8+
   - pip (Python package manager)

2. **Install dependencies**
   ```bash
   pip install -r requirements.txt
   ```

3. **Run the application**
   ```bash
   python app.py
   ```

   The API will be available at `http://localhost:5000`

## Deployment

### Deployment on Render

1. Push your code to GitHub
2. Create a new Web Service on Render
3. Connect your GitHub repository
4. Render will automatically detect the `render.yaml` file
5. Set your environment variables in the Render dashboard:
   - `GEMINI_API_KEY`: Your Google Gemini API key
6. Deploy!

## API Endpoints

### Health Check
- `GET /api/health`
  - Check if the API is running

### Invoice Management
- `POST /api/invoices`
  - Submit a new invoice
  - **Request Body**: JSON invoice data
  - **Required Fields**: `invoice_number`, `vendor_id`, `date`, `amount`, `currency`

- `GET /api/invoices`
  - List all invoices
  - **Query Parameters**:
    - `status`: Filter by status (e.g., PENDING_SYNC, SYNCED)
    - `vendor_id`: Filter by vendor ID

### SAP Synchronization
- `POST /api/sync`
  - Manually trigger synchronization of pending invoices with SAP

## Example Requests

### Submit an Invoice
```bash
curl -X POST http://localhost:5000/api/invoices \
  -H "Content-Type: application/json" \
  -d '{
    "invoice_number": "INV-2023-001",
    "vendor_id": "VENDOR123",
    "date": "2023-11-12",
    "amount": 1000.50,
    "currency": "INR",
    "description": "Monthly service fee"
  }'
```

### List All Invoices
```bash
curl http://localhost:5000/api/invoices
```

### Sync Invoices with SAP
```bash
curl -X POST http://localhost:5000/api/sync
```

## Data Storage
- Invoices are stored in `invoices.json`
- Error logs are stored in `error_log.json`

## Validation Rules
- All required fields must be present
- Amount must be greater than 0
- Date must be in YYYY-MM-DD format
- Currency must be either INR or USD (defaults to INR)
- Invoices over 50,000 INR without tax will generate a warning
- Duplicate invoice numbers for the same vendor are not allowed

## Error Handling
- Invalid requests return appropriate HTTP status codes (4xx for client errors, 5xx for server errors)
- Detailed error messages are included in the response
- All errors are logged to `error_log.json`
