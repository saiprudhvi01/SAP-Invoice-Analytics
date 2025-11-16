from flask import Flask, request, jsonify, render_template, send_from_directory
import json
import os
import uuid
from datetime import datetime
from typing import Dict, Any, Tuple, List
import pytz
import google.generativeai as genai
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

# Configure Gemini API
GEMINI_API_KEY = os.getenv('GEMINI_API_KEY')
if not GEMINI_API_KEY:
    print("WARNING: GEMINI_API_KEY environment variable not set. Chatbot will not work.")
else:
    genai.configure(api_key=GEMINI_API_KEY)

# Function to get a free model that supports generateContent
def get_available_model():
    try:
        models = genai.list_models()
        # Prioritize officially supported models for generateContent
        supported_models = [
            'models/gemini-2.5-flash',
            'models/gemini-2.5-flash-lite',
            'models/gemini-2.5-pro',
            'models/gemini-2.0-flash',
            'models/gemini-2.0-flash-lite'
        ]
        for model in models:
            if model.name in supported_models and 'generateContent' in model.supported_generation_methods:
                return model.name
        # Fallback to any model supporting generateContent
        for model in models:
            if 'generateContent' in model.supported_generation_methods:
                return model.name
        raise ValueError("No suitable model found that supports generateContent")
    except Exception as e:
        raise ValueError(f"Error listing models: {str(e)}")

# Initialize the model
model = None
if GEMINI_API_KEY:
    try:
        model_name = get_available_model()
        model = genai.GenerativeModel(model_name)
        print(f"Using model: {model_name}")
    except Exception as e:
        print(f"Error initializing Gemini model: {str(e)}")
        model = None

app = Flask(__name__, static_folder='static', template_folder='templates')
app.config['JSON_SORT_KEYS'] = False

# Configuration
INVOICE_DB = "invoices.json"
ERROR_LOG = "error_log.json"
SUPPORTED_CURRENCIES = ["INR", "USD"]
DEFAULT_CURRENCY = "INR"
TAX_THRESHOLD = 50000  # Amount in INR above which GST is required

# Load data from JSON file
def load_json_file(filename: str, default: Any = None) -> Any:
    """Load data from a JSON file."""
    if os.path.exists(filename):
        try:
            with open(filename, "r") as f:
                return json.load(f)
        except json.JSONDecodeError:
            return default or []
    return default or []

def save_to_json(data: Any, filename: str) -> None:
    """Save data to a JSON file."""
    with open(filename, "w") as f:
        json.dump(data, f, indent=4)

def validate_invoice(invoice_data: Dict[str, Any]) -> Dict[str, Any]:
    """
    Validate and transform invoice data based on business rules.
    Returns a dictionary containing validation results and processed data.
    """
    errors = []
    warnings = []
    processed_data = {k: v for k, v in invoice_data.items() if v is not None and v != ''}
    
    # Rule 1: Check mandatory fields with better error messages
    required_fields = [
        ("invoice_number", "Invoice number is required"),
        ("vendor_id", "Vendor ID is required"),
        ("date", "Invoice date is required"),
        ("amount", "Amount is required"),
        ("currency", "Currency is required")
    ]
    
    for field, error_msg in required_fields:
        if field not in processed_data or not str(processed_data[field]).strip():
            errors.append(error_msg)
    
    # If mandatory fields are missing, skip further validation
    if errors:
        return {
            "is_valid": False,
            "errors": errors,
            "warnings": [],
            "data": processed_data
        }
    
    # Clean and format data
    processed_data["invoice_number"] = str(processed_data["invoice_number"]).strip()
    processed_data["vendor_id"] = str(processed_data["vendor_id"]).strip()
    
    # Rule 2: Validate amount
    try:
        amount = float(processed_data["amount"])
        processed_data["amount"] = amount  # Ensure it's stored as float
        if amount <= 0:
            errors.append("Amount must be greater than 0")
        
        # Rule 3: Check for GST requirement
        if amount > TAX_THRESHOLD and not processed_data.get("tax_amount"):
            warnings.append(f"Invoice amount exceeds {TAX_THRESHOLD} {DEFAULT_CURRENCY}. GST should be included.")
    except (ValueError, TypeError) as e:
        errors.append("Invalid amount format. Must be a valid number.")
    
    # Rule 4: Validate date format
    try:
        if isinstance(processed_data["date"], str):
            # Handle date string
            invoice_date = datetime.strptime(processed_data["date"].strip(), "%Y-%m-%d")
            processed_data["date"] = invoice_date.date().isoformat()
        else:
            # Handle date object (if coming from form)
            processed_data["date"] = processed_data["date"].isoformat()
    except (ValueError, TypeError) as e:
        errors.append("Invalid date format. Please use YYYY-MM-DD format.")
    
    # Rule 5: Validate currency
    if "currency" in processed_data:
        currency = str(processed_data["currency"]).strip().upper()
        if currency not in SUPPORTED_CURRENCIES:
            warnings.append(f"Currency '{currency}' is not supported. Defaulting to '{DEFAULT_CURRENCY}'.")
            processed_data["currency"] = DEFAULT_CURRENCY
        else:
            processed_data["currency"] = currency
    
    # Rule 6: Check for duplicate invoice number (only for new invoices)
    if "id" not in processed_data:  # Only check for new invoices
        existing_invoices = load_json_file(INVOICE_DB, [])
        for inv in existing_invoices:
            if (str(inv.get("invoice_number", "")).strip().lower() == 
                str(processed_data["invoice_number"]).strip().lower() and 
                str(inv.get("vendor_id", "")).strip().lower() == 
                str(processed_data["vendor_id"]).strip().lower()):
                errors.append("An invoice with this number already exists for this vendor.")
                break
    
    # Add timestamps and status if not present
    if "id" not in processed_data:  # New invoice
        processed_data["created_at"] = datetime.now(pytz.utc).isoformat()
        processed_data["status"] = "PENDING_SYNC"
    
    processed_data["updated_at"] = datetime.now(pytz.utc).isoformat()
    
    return {
        "is_valid": len(errors) == 0,
        "errors": errors,
        "warnings": warnings,
        "data": processed_data
    }

@app.route('/')
def index():
    """Render the main web interface."""
    return render_template('index.html')

@app.route('/<path:path>')
def serve_static(path):
    """Serve static files."""
    return send_from_directory('static', path)

@app.route('/api/health')
def health_check():
    """Health check endpoint."""
    return jsonify({
        "status": "ok",
        "timestamp": datetime.now(pytz.UTC).isoformat(),
        "version": "1.0.0"
    }), 200

@app.route('/api/invoices', methods=['POST'])
def create_invoice():
    """
    Endpoint to receive and process invoice data from vendor portal.
    """
    print("\n=== New Invoice Request ===")  # Debug log
    print(f"Headers: {dict(request.headers)}")  # Debug log
    
    try:
        # Check content type
        content_type = request.headers.get('Content-Type', '').lower()
        
        # Parse request data based on content type
        if 'application/json' in content_type:
            if not request.data:  # Check if request body is empty
                return jsonify({
                    "status": "error",
                    "message": "Request body is empty",
                    "errors": ["No data provided in the request body"]
                }), 400
                
            try:
                invoice_data = request.get_json()
                if invoice_data is None:
                    raise ValueError("Invalid JSON data")
            except Exception as e:
                print(f"Error parsing JSON: {str(e)}")  # Debug log
                return jsonify({
                    "status": "error",
                    "message": "Invalid JSON data",
                    "errors": ["The request contains invalid JSON"]
                }), 400
        else:
            # Try to parse form data if not JSON
            try:
                invoice_data = request.form.to_dict()
                # Convert amount and tax_amount to float if they exist
                for field in ['amount', 'tax_amount']:
                    if field in invoice_data:
                        try:
                            invoice_data[field] = float(invoice_data[field])
                        except (ValueError, TypeError):
                            pass  # Let the validator handle this
            except Exception as e:
                print(f"Error parsing form data: {str(e)}")  # Debug log
                return jsonify({
                    "status": "error",
                    "message": "Invalid form data",
                    "errors": ["The request contains invalid form data"]
                }), 400
        
        print(f"Received invoice data: {json.dumps(invoice_data, indent=2)}")  # Debug log
        
        # Validate the invoice data
        result = validate_invoice(invoice_data)
        print(f"Validation result: {json.dumps(result, indent=2)}")  # Debug log
        
        if not result["is_valid"]:
            # Log the error
            error_entry = {
                "timestamp": datetime.now(pytz.utc).isoformat(),
                "data": invoice_data,
                "errors": result["errors"],
                "warnings": result.get("warnings", [])
            }
            
            # Load and update error log
            error_log = load_json_file(ERROR_LOG, [])
            error_log.append(error_entry)
            save_to_json(error_log, ERROR_LOG)
            
            print(f"Validation failed. Errors: {result['errors']}")  # Debug log
            
            return jsonify({
                "status": "error",
                "message": "Validation failed. Please check the errors below.",
                "errors": result["errors"],
                "warnings": result.get("warnings", [])
            }), 400
        
        # If valid, prepare the invoice data
        processed_invoice = result["data"]
        
        # Generate a unique ID if not provided
        if "id" not in processed_invoice:
            existing_invoices = load_json_file(INVOICE_DB, [])
            new_id = max([int(inv.get("id", 0)) for inv in existing_invoices] + [0]) + 1
            processed_invoice["id"] = str(new_id)
        
        # Add timestamps
        current_time = datetime.now(pytz.utc).isoformat()
        if "created_at" not in processed_invoice:
            processed_invoice["created_at"] = current_time
        processed_invoice["updated_at"] = current_time
        
        # Ensure status is set
        if "status" not in processed_invoice:
            processed_invoice["status"] = "PENDING_SYNC"
        
        # Save to database
        invoices = load_json_file(INVOICE_DB, [])
        invoices.append(processed_invoice)
        save_to_json(invoices, INVOICE_DB)
        
        print(f"Invoice saved successfully. ID: {processed_invoice['id']}, Number: {processed_invoice.get('invoice_number')}")  # Debug log
        
        # Prepare response
        response_data = {
            "status": "success",
            "message": "Invoice received and queued for synchronization",
            "invoice_id": processed_invoice["id"],
            "invoice_number": processed_invoice.get("invoice_number"),
            "status": processed_invoice["status"]
        }
        
        # Add warnings if any
        if result.get("warnings"):
            response_data["warnings"] = result["warnings"]
        
        print(f"Sending response: {json.dumps(response_data, indent=2)}")  # Debug log
        return jsonify(response_data), 202
        
    except Exception as e:
        import traceback
        error_trace = traceback.format_exc()
        print(f"\n=== UNEXPECTED ERROR ===\n{error_trace}\n======================\n")  # Debug log
        
        return jsonify({
            "status": "error",
            "message": "An unexpected error occurred while processing your request",
            "error": str(e),
            "errors": ["An internal server error occurred. Please try again later."]
        }), 500

@app.route('/api/invoices', methods=['GET'])
def list_invoices():
    """List all invoices with optional filtering."""
    try:
        print("\n=== Fetching Invoices ===")  # Debug log
        
        # Load and validate invoices
        invoices = load_json_file(INVOICE_DB, [])
        print(f"Found {len(invoices)} raw invoice records")  # Debug log
        
        # Process each invoice to ensure required fields
        processed_invoices = []
        for invoice in invoices:
            try:
                # Ensure required fields exist
                if not isinstance(invoice, dict):
                    print(f"Skipping invalid invoice (not a dictionary): {invoice}")
                    continue
                    
                # Set default values for required fields
                if 'id' not in invoice:
                    # Generate an ID if missing
                    existing_ids = [int(i.get('id', 0)) for i in invoices if i.get('id', '').isdigit()]
                    new_id = str(max(existing_ids, default=0) + 1) if existing_ids else '1'
                    invoice['id'] = new_id
                    print(f"Added missing ID to invoice: {invoice.get('invoice_number')} -> ID: {new_id}")
                
                if 'status' not in invoice:
                    invoice['status'] = 'PENDING_SYNC'
                    print(f"Added missing status to invoice {invoice['id']}: PENDING_SYNC")
                
                # Ensure dates are in the correct format
                if 'created_at' not in invoice:
                    invoice['created_at'] = datetime.now(pytz.utc).isoformat()
                
                if 'updated_at' not in invoice:
                    invoice['updated_at'] = datetime.now(pytz.utc).isoformat()
                
                # Add to processed list
                processed_invoices.append(invoice)
                
            except Exception as e:
                print(f"Error processing invoice {invoice.get('id', 'unknown')}: {str(e)}")
                continue
        
        # Apply filters
        filtered_invoices = processed_invoices.copy()
        
        # Status filter
        status = request.args.get('status')
        if status:
            status = status.upper()
            filtered_invoices = [inv for inv in filtered_invoices 
                              if str(inv.get('status', '')).upper() == status]
        
        # Vendor ID filter
        vendor_id = request.args.get('vendor_id')
        if vendor_id:
            filtered_invoices = [inv for inv in filtered_invoices 
                              if str(inv.get('vendor_id', '')).lower() == str(vendor_id).lower()]
        
        # Sort by date (newest first)
        filtered_invoices.sort(key=lambda x: x.get('created_at', ''), reverse=True)
        
        print(f"Returning {len(filtered_invoices)} invoices after filtering")  # Debug log
        
        return jsonify({
            "status": "success",
            "count": len(filtered_invoices),
            "data": filtered_invoices
        }), 200
        
    except Exception as e:
        error_msg = f"Error listing invoices: {str(e)}"
        print(error_msg)  # Debug log
        return jsonify({
            "status": "error",
            "message": "Failed to fetch invoices. Please try again.",
            "error": str(e)
        }), 500

@app.route('/api/invoices/<invoice_id>', methods=['DELETE'])
def delete_invoice(invoice_id):
    """
    Delete an invoice by ID.
    """
    try:
        # Load current invoices
        invoices = load_json_file(INVOICE_DB, [])
        
        # Find the invoice to delete
        invoice_to_delete = None
        for i, invoice in enumerate(invoices):
            invoice_id_value = invoice.get("id")
            # Handle None IDs and string conversion
            if invoice_id_value is not None and str(invoice_id_value) == str(invoice_id):
                invoice_to_delete = invoice
                break
        
        if not invoice_to_delete:
            # Debug: show all invoice IDs
            print(f"Available invoice IDs: {[inv.get('id') for inv in invoices]}")
            print(f"Looking for invoice ID: {invoice_id}")
            
            return jsonify({
                "status": "error",
                "message": f"Invoice with ID {invoice_id} not found"
            }), 404
        
        # Don't allow deletion of synced invoices
        if invoice_to_delete.get("status") == "SYNCED":
            return jsonify({
                "status": "error",
                "message": "Cannot delete invoices that have already been synced with SAP"
            }), 400
        
        # Save to deleted invoices before removal
        deleted_invoices = load_json_file('deleted_invoices.json', [])
        deleted_invoice = invoice_to_delete.copy()
        deleted_invoice['deleted_at'] = datetime.now().isoformat()
        deleted_invoice['original_id'] = deleted_invoice.get('id')
        deleted_invoice['id'] = str(uuid.uuid4())  # New ID for deleted invoice record
        deleted_invoices.append(deleted_invoice)
        save_to_json(deleted_invoices, 'deleted_invoices.json')
        
        # Remove the invoice
        invoices = [inv for inv in invoices if inv.get("id") != invoice_to_delete.get("id")]
        
        # Save updated invoices
        save_to_json(invoices, INVOICE_DB)
        
        print(f"Deleted invoice {invoice_id}: {invoice_to_delete.get('invoice_number')}")  # Debug log
        
        return jsonify({
            "status": "success",
            "message": f"Invoice {invoice_to_delete.get('invoice_number')} deleted successfully"
        }), 200
        
    except Exception as e:
        error_msg = f"Error deleting invoice {invoice_id}: {str(e)}"
        print(error_msg)  # Debug log
        
        return jsonify({
            "status": "error",
            "message": "Failed to delete invoice",
            "error": str(e)
        }), 500

@app.route('/api/sync', methods=['POST'])
def sync_invoices():
    """
    Synchronize pending invoices with SAP.
    In a real scenario, this would connect to SAP CPI or directly to SAP.
    """
    try:
        print("\n=== Starting SAP Sync ===")  # Debug log
        
        # Parse request body to get specific invoice IDs (if provided)
        request_data = request.get_json() or {}
        specific_invoice_ids = request_data.get('invoice_ids', [])
        
        # Load current invoices
        invoices = load_json_file(INVOICE_DB, [])
        
        # Filter invoices based on request
        if specific_invoice_ids:
            # Sync only specific invoices
            pending_invoices = [inv for inv in invoices 
                              if inv.get("status") == "PENDING_SYNC" and inv.get("id") in specific_invoice_ids]
            
            # Also reset ERROR status invoices to PENDING_SYNC if they're in the specific list
            for inv in invoices:
                if (inv.get("status") == "ERROR" and 
                    inv.get("id") in specific_invoice_ids and
                    inv.get("id") not in [p.get("id") for p in pending_invoices]):
                    inv["status"] = "PENDING_SYNC"
                    inv.pop("last_error", None)
                    inv.pop("last_sync_attempt", None)
                    pending_invoices.append(inv)
                    print(f"Reset ERROR invoice {inv.get('id')} to PENDING_SYNC for retry")
            
            print(f"Found {len(pending_invoices)} specific invoices to sync out of {len(specific_invoice_ids)} requested")
        else:
            # Sync all pending invoices (original behavior)
            pending_invoices = [inv for inv in invoices if inv.get("status") == "PENDING_SYNC"]
            print(f"Found {len(pending_invoices)} pending invoices to sync")
        
        if not pending_invoices:
            print("No pending invoices to sync")  # Debug log
            return jsonify({
                "status": "success",
                "message": "No pending invoices to sync",
                "synced_count": 0
            }), 200
        
        print(f"Processing {len(pending_invoices)} invoices for sync")  # Debug log
        
        # Simulate SAP synchronization
        synced_count = 0
        sync_errors = []
        
        for invoice in pending_invoices:
            try:
                invoice_id = invoice.get('id') or invoice.get('invoice_number', 'unknown')
                print(f"Syncing invoice {invoice_id}...")  # Debug log
                
                # In a real scenario, this would make an API call to SAP
                # For demonstration, we'll simulate a 90% success rate
                import random
                if random.random() < 0.9:  # 90% success rate for demo
                    invoice["status"] = "SYNCED"
                    invoice["synced_at"] = datetime.now(pytz.utc).isoformat()
                    invoice["sync_message"] = "Successfully synced with SAP"
                    synced_count += 1
                    print(f"Successfully synced invoice {invoice_id}")  # Debug log
                else:
                    # Simulate a failure
                    error_msg = "SAP system returned an error"
                    invoice["status"] = "ERROR"
                    invoice["last_error"] = error_msg
                    invoice["last_sync_attempt"] = datetime.now(pytz.utc).isoformat()
                    sync_errors.append(f"Failed to sync invoice {invoice_id}: {error_msg}")
                    print(f"Failed to sync invoice {invoice_id}: {error_msg}")  # Debug log
                    
            except Exception as e:
                error_msg = str(e)
                print(f"Error syncing invoice {invoice_id}: {error_msg}")  # Debug log
                invoice["status"] = "ERROR"
                invoice["last_error"] = error_msg
                invoice["last_sync_attempt"] = datetime.now(pytz.utc).isoformat()
                sync_errors.append(f"Error syncing invoice {invoice_id}: {error_msg}")
        
        # Save updated invoices
        save_to_json(invoices, INVOICE_DB)
        
        # Prepare response
        response_data = {
            "synced_count": synced_count,
            "error_count": len(sync_errors)
        }
        
        if sync_errors:
            response_data["status"] = "partial"
            response_data["errors"] = sync_errors
            response_data["message"] = f"Sync completed with {len(sync_errors)} error(s). {synced_count} invoice(s) synced successfully."
        else:
            response_data["status"] = "success"
            response_data["message"] = f"Successfully synced {synced_count} invoice(s) to SAP."
        
        print(f"Sync completed: {synced_count} synced, {len(sync_errors)} errors")  # Debug log
        
        return jsonify(response_data), 200
            
    except Exception as e:
        error_msg = f"Error during sync process: {str(e)}"
        print(error_msg)  # Debug log
        
        return jsonify({
            "status": "error",
            "message": "Failed to complete sync process",
            "error": str(e)
        }), 500

@app.route('/api/invoices/restore/<deleted_id>', methods=['POST'])
def restore_invoice(deleted_id):
    """
    Restore a deleted invoice.
    """
    try:
        # Load deleted invoices
        deleted_invoices = load_json_file('deleted_invoices.json', [])
        
        # Find the deleted invoice
        deleted_invoice = None
        for invoice in deleted_invoices:
            if invoice.get('id') == deleted_id:
                deleted_invoice = invoice
                break
        
        if not deleted_invoice:
            return jsonify({
                "status": "error",
                "message": "Deleted invoice not found"
            }), 404
        
        # Load current invoices
        invoices = load_json_file(INVOICE_DB, [])
        
        # Check if invoice with same number already exists
        for inv in invoices:
            if inv.get('invoice_number') == deleted_invoice.get('invoice_number') and \
               inv.get('vendor_id') == deleted_invoice.get('vendor_id'):
                return jsonify({
                    "status": "error",
                    "message": "Invoice with this number already exists for this vendor"
                }), 400
        
        # Prepare invoice for restoration
        restored_invoice = deleted_invoice.copy()
        restored_invoice['id'] = deleted_invoice.get('original_id', str(uuid.uuid4()))
        restored_invoice['status'] = 'PENDING_SYNC'
        restored_invoice['updated_at'] = datetime.now().isoformat()
        
        # Remove deleted-specific fields
        restored_invoice.pop('deleted_at', None)
        restored_invoice.pop('original_id', None)
        
        # Add to invoices
        invoices.append(restored_invoice)
        save_to_json(invoices, INVOICE_DB)
        
        # Remove from deleted invoices
        deleted_invoices = [inv for inv in deleted_invoices if inv.get('id') != deleted_id]
        save_to_json(deleted_invoices, 'deleted_invoices.json')
        
        return jsonify({
            "status": "success",
            "message": f"Invoice {restored_invoice.get('invoice_number')} restored successfully",
            "invoice": restored_invoice
        }), 200
        
    except Exception as e:
        error_msg = f"Error restoring invoice: {str(e)}"
        print(error_msg)
        
        return jsonify({
            "status": "error",
            "message": "Failed to restore invoice",
            "error": str(e)
        }), 500

@app.route('/api/deleted-invoices', methods=['GET'])
def get_deleted_invoices():
    """
    Get all deleted invoices.
    """
    try:
        deleted_invoices = load_json_file('deleted_invoices.json', [])
        
        # Sort by deleted_at (newest first)
        deleted_invoices.sort(key=lambda x: x.get('deleted_at', ''), reverse=True)
        
        return jsonify({
            "status": "success",
            "data": deleted_invoices,
            "count": len(deleted_invoices)
        }), 200
        
    except Exception as e:
        error_msg = f"Error fetching deleted invoices: {str(e)}"
        print(error_msg)
        
        return jsonify({
            "status": "error",
            "message": "Failed to fetch deleted invoices",
            "error": str(e)
        }), 500

@app.route('/api/chat', methods=['POST'])
def chat():
    """
    Chat with AI assistant
    """
    if not model:
        return jsonify({'error': 'Chatbot service not available - API key not configured'}), 503
    
    user_message = request.json.get('message')
    if not user_message:
        return jsonify({'error': 'No message provided'}), 400
    
    try:
        response = model.generate_content(user_message)
        bot_reply = response.text
        return jsonify({'reply': bot_reply})
    except Exception as e:
        return jsonify({'error': str(e)}), 500

if __name__ == '__main__':
    # Create empty files if they don't exist
    if not os.path.exists(INVOICE_DB):
        save_to_json([], INVOICE_DB)
    if not os.path.exists(ERROR_LOG):
        save_to_json([], ERROR_LOG)
    
    # Ensure static and templates directories exist
    os.makedirs('static/css', exist_ok=True)
    os.makedirs('static/js', exist_ok=True)
    os.makedirs('static/images', exist_ok=True)
    os.makedirs('templates', exist_ok=True)
        
    app.run(debug=True, host='0.0.0.0', port=5000)

# Global error handlers to ensure JSON responses
@app.errorhandler(404)
def not_found(error):
    if request.path.startswith('/api/'):
        return jsonify({
            "status": "error",
            "message": "API endpoint not found",
            "error": str(error)
        }), 404
    return render_template('index.html')

@app.errorhandler(500)
def internal_error(error):
    if request.path.startswith('/api/'):
        return jsonify({
            "status": "error",
            "message": "Internal server error",
            "error": str(error)
        }), 500
    return render_template('index.html')

@app.errorhandler(400)
def bad_request(error):
    if request.path.startswith('/api/'):
        return jsonify({
            "status": "error",
            "message": "Bad request",
            "error": str(error)
        }), 400
    return render_template('index.html')
