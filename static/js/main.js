// API Base URL
const API_BASE_URL = '/api';

// DOM Elements
const dashboardSection = document.getElementById('dashboard-section');
const invoiceSection = document.getElementById('invoice-section');
const recentInvoicesTable = document.querySelector('#recent-invoices tbody');
const invoiceTable = document.querySelector('#invoice-table tbody');
const invoiceForm = document.getElementById('invoiceForm');
const invoiceModal = new bootstrap.Modal(document.getElementById('invoiceModal'));
const viewInvoiceModal = new bootstrap.Modal(document.getElementById('viewInvoiceModal'));
const syncToast = new bootstrap.Toast(document.getElementById('syncToast'));

// Initialize tooltips
var tooltipTriggerList = [].slice.call(document.querySelectorAll('[data-bs-toggle="tooltip"]'))
var tooltipList = tooltipTriggerList.map(function (tooltipTriggerEl) {
    return new bootstrap.Tooltip(tooltipTriggerEl)
});

// Chatbot functionality
let chatbotModal;
document.addEventListener('DOMContentLoaded', function() {
    chatbotModal = new bootstrap.Modal(document.getElementById('chatbotModal'));
});

// Toggle chatbot modal
function toggleChatbot() {
    chatbotModal.toggle();
}

// Send message to chatbot
async function sendMessage() {
    const input = document.getElementById('chat-input');
    const message = input.value.trim();
    
    if (!message) return;
    
    const chatMessages = document.getElementById('chat-messages');
    
    // Add user message
    const userMessageDiv = document.createElement('div');
    userMessageDiv.className = 'd-flex justify-content-end mb-3';
    userMessageDiv.innerHTML = `
        <div class="bg-primary text-white p-3 rounded-3" style="max-width: 70%;">
            <strong>You:</strong> ${message}
        </div>
    `;
    chatMessages.appendChild(userMessageDiv);
    
    // Clear input
    input.value = '';
    
    // Add typing indicator
    const typingDiv = document.createElement('div');
    typingDiv.className = 'd-flex justify-content-start mb-3';
    typingDiv.innerHTML = `
        <div class="bg-light p-3 rounded-3" style="max-width: 70%;">
            <div class="d-flex align-items-center">
                <div class="spinner-border spinner-border-sm me-2" role="status">
                    <span class="visually-hidden">Loading...</span>
                </div>
                <strong>Bot:</strong> <span class="text-muted">Typing...</span>
            </div>
        </div>
    `;
    chatMessages.appendChild(typingDiv);
    
    // Scroll to bottom
    chatMessages.scrollTop = chatMessages.scrollHeight;
    
    try {
        const response = await fetch('/api/chat', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ message: message })
        });
        
        const result = await response.json();
        
        // Remove typing indicator
        typingDiv.remove();
        
        // Add bot response
        const botMessageDiv = document.createElement('div');
        botMessageDiv.className = 'd-flex justify-content-start mb-3';
        
        if (result.error) {
            botMessageDiv.innerHTML = `
                <div class="bg-danger text-white p-3 rounded-3" style="max-width: 70%;">
                    <strong>Bot Error:</strong> ${result.error}
                </div>
            `;
        } else {
            botMessageDiv.innerHTML = `
                <div class="bg-light p-3 rounded-3" style="max-width: 70%;">
                    <strong>Bot:</strong> ${result.reply}
                </div>
            `;
        }
        
        chatMessages.appendChild(botMessageDiv);
        
    } catch (error) {
        typingDiv.remove();
        const errorDiv = document.createElement('div');
        errorDiv.className = 'd-flex justify-content-start mb-3';
        errorDiv.innerHTML = `
            <div class="bg-danger text-white p-3 rounded-3" style="max-width: 70%;">
                <strong>Bot Error:</strong> Failed to connect to chat service
            </div>
        `;
        chatMessages.appendChild(errorDiv);
    }
    
    // Scroll to bottom
    chatMessages.scrollTop = chatMessages.scrollHeight;
}

// State
let invoices = [];

// Initialize the application
document.addEventListener('DOMContentLoaded', function() {
    console.log('DOM loaded, initializing application...');
    
    // Load data for the current page
    if (document.querySelector('#dashboard')) {
        console.log('Loading dashboard...');
        loadDashboard();
    }
    // Check API status
    checkApiStatus();
    
    // Setup event listeners
    setupEventListeners();
    
    // Initial load
    loadDashboard();
    
    // Set up auto-refresh every 30 seconds
    setInterval(loadDashboard, 30000);
});

// Set up event listeners
function setupEventListeners() {
    // Dashboard buttons
    const btnNewInvoice = document.getElementById('btn-new-invoice');
    if (btnNewInvoice) {
        btnNewInvoice.addEventListener('click', () => showInvoiceModal());
    }
    
    const btnViewAll = document.getElementById('btn-view-all');
    if (btnViewAll) {
        btnViewAll.addEventListener('click', () => showSection('invoices'));
    }
    
    const btnAnalytics = document.getElementById('btn-analytics');
    if (btnAnalytics) {
        btnAnalytics.addEventListener('click', () => showSection('analytics'));
    }
    
    // Invoice section buttons
    const btnAddInvoice = document.getElementById('btn-add-invoice');
    if (btnAddInvoice) {
        btnAddInvoice.addEventListener('click', () => showInvoiceModal());
    }
    
    // Dashboard refresh button
    const btnRefreshDeleted = document.getElementById('btn-refresh-deleted');
    if (btnRefreshDeleted) {
        btnRefreshDeleted.addEventListener('click', () => loadDeletedInvoices());
    }
    
    // Invoice form
    const invoiceForm = document.getElementById('invoice-form');
    if (invoiceForm) {
        invoiceForm.addEventListener('submit', function(e) {
            e.preventDefault();
            saveInvoice();
        });
    }
    
    // Modal buttons
    const btnSaveInvoice = document.getElementById('btnSaveInvoice');
    if (btnSaveInvoice) {
        btnSaveInvoice.addEventListener('click', () => saveInvoice());
    }
    
    // Search and filter listeners
    const searchInput = document.getElementById('search-input');
    if (searchInput) {
        searchInput.addEventListener('input', filterInvoices);
    }
    
    const statusFilter = document.getElementById('status-filter');
    if (statusFilter) {
        statusFilter.addEventListener('change', filterInvoices);
    }
    
    const dateFilter = document.getElementById('date-filter');
    if (dateFilter) {
        dateFilter.addEventListener('change', filterInvoices);
    }
    
    // Export and clear buttons
    const btnExportCsv = document.getElementById('btn-export-csv');
    if (btnExportCsv) {
        btnExportCsv.addEventListener('click', () => exportToCSV());
    }
    
    const btnClearFilters = document.getElementById('btn-clear-filters');
    if (btnClearFilters) {
        btnClearFilters.addEventListener('click', () => clearFilters());
    }
    
    const btnSyncSelected = document.getElementById('btn-sync-selected');
    if (btnSyncSelected) {
        btnSyncSelected.addEventListener('click', () => syncSelectedInvoices());
    }
    
    // Select all checkbox
    const selectAll = document.getElementById('selectAll');
    if (selectAll) {
        selectAll.addEventListener('change', function(e) {
            const checkboxes = document.querySelectorAll('.invoice-checkbox:not(:disabled)');
            checkboxes.forEach(checkbox => {
                checkbox.checked = e.target.checked;
            });
            updateSyncSelectedButton();
        });
    }
    
    // Form field calculations
    const amount = document.getElementById('amount');
    if (amount) {
        amount.addEventListener('input', calculateTotal);
    }
    
    const taxAmount = document.getElementById('taxAmount');
    if (taxAmount) {
        taxAmount.addEventListener('input', calculateTotal);
    }
}


// Check API status
async function checkApiStatus() {
    try {
        const response = await fetch(`${API_BASE_URL}/health`);
        const data = await response.json();
        
        const statusIndicator = document.getElementById('status-indicator');
        const statusText = document.getElementById('status-text');
        
        if (data.status === 'ok') {
            statusIndicator.className = 'status-indicator status-online';
            statusText.textContent = 'API Online';
        } else {
            statusIndicator.className = 'status-indicator status-offline';
            statusText.textContent = 'API Offline';
        }
    } catch (error) {
        console.error('Error checking API status:', error);
        const statusIndicator = document.getElementById('status-indicator');
        const statusText = document.getElementById('status-text');
        statusIndicator.className = 'status-indicator status-offline';
        statusText.textContent = 'API Unreachable';
    }
}

// Load dashboard data
async function loadDashboard() {
    loadRecentInvoices();
    updateKPICards();
}

// Load deleted invoices
async function loadDeletedInvoices() {
    try {
        const response = await fetch(`${API_BASE_URL}/deleted-invoices`);
        const result = await response.json();
        
        if (result.status === 'success') {
            const deletedInvoices = result.data || [];
            updateDeletedInvoicesTable(deletedInvoices);
        }
    } catch (error) {
        console.error('Error loading deleted invoices:', error);
    }
}

// Update deleted invoices table
function updateDeletedInvoicesTable(deletedInvoices) {
    const tableBody = document.querySelector('#deleted-invoices-table tbody');
    const noDeletedMessage = document.getElementById('no-deleted-invoices');
    
    if (!tableBody) return;
    
    if (deletedInvoices.length === 0) {
        tableBody.innerHTML = '';
        if (noDeletedMessage) {
            noDeletedMessage.style.display = 'block';
        }
        return;
    }
    
    if (noDeletedMessage) {
        noDeletedMessage.style.display = 'none';
    }
    
    tableBody.innerHTML = deletedInvoices.map(invoice => `
        <tr>
            <td>${invoice.invoice_number || ''}</td>
            <td>Vendor ${invoice.vendor_id || ''}</td>
            <td>${invoice.currency || 'INR'} ${parseFloat(invoice.amount || 0).toFixed(2)}</td>
            <td>${formatDate(invoice.date)}</td>
            <td>${formatDate(invoice.deleted_at)}</td>
            <td><span class="badge bg-danger">Deleted</span></td>
            <td>
                <button class="btn btn-sm btn-success" onclick="restoreInvoice('${invoice.id}')">
                    <i class="bi bi-arrow-counterclockwise"></i> Restore
                </button>
            </td>
        </tr>
    `).join('');
}

// Restore invoice
async function restoreInvoice(deletedId) {
    if (!confirm('Are you sure you want to restore this invoice?')) {
        return;
    }
    
    try {
        const response = await fetch(`${API_BASE_URL}/invoices/restore/${deletedId}`, {
            method: 'POST'
        });
        
        const result = await response.json();
        
        if (result.status === 'success') {
            showToast('Success', result.message, 'success');
            loadDashboard();
            loadInvoices();
        } else {
            showToast('Error', result.message || 'Failed to restore invoice', 'danger');
        }
    } catch (error) {
        console.error('Error restoring invoice:', error);
        showToast('Error', 'Failed to restore invoice', 'danger');
    }
}

// Update KPI cards
async function updateKPICards() {
    try {
        const response = await fetch(`${API_BASE_URL}/invoices`);
        const result = await response.json();
        
        if (result.status === 'success') {
            const invoices = result.data || [];
            
            // Update counts
            const totalInvoicesEl = document.getElementById('total-invoices');
            const syncedInvoicesEl = document.getElementById('synced-invoices');
            const pendingInvoicesEl = document.getElementById('pending-invoices');
            const errorInvoicesEl = document.getElementById('error-invoices');
            
            if (totalInvoicesEl) totalInvoicesEl.textContent = invoices.length;
            if (syncedInvoicesEl) syncedInvoicesEl.textContent = invoices.filter(i => i.status === 'SYNCED').length;
            if (pendingInvoicesEl) pendingInvoicesEl.textContent = invoices.filter(i => i.status === 'PENDING_SYNC').length;
            if (errorInvoicesEl) errorInvoicesEl.textContent = invoices.filter(i => i.status === 'ERROR' || i.status === 'FAILED').length;
        }
    } catch (error) {
        console.error('Error updating KPI cards:', error);
    }
}

// Load recent invoices
async function loadRecentInvoices() {
    try {
        const response = await fetch(`${API_BASE_URL}/invoices`);
        const result = await response.json();
        
        if (result.status === 'success') {
            const invoices = result.data || [];
            
            // Update recent invoices table
            updateRecentInvoicesTable(invoices.slice(0, 5));
        }
    } catch (error) {
        console.error('Error loading dashboard data:', error);
        showToast('Error', error.message || 'Failed to load dashboard data', 'danger');
    }
}

// Load all invoices
async function loadInvoices() {
    console.log('Loading invoices...');
    try {
        const response = await fetch(`${API_BASE_URL}/invoices`);
        console.log('Response status:', response.status);
        const result = await response.json();
        console.log('API response:', result);
        
        if (!response.ok) {
            throw new Error(result.message || 'Failed to load invoices');
        }
        
        invoices = result.data || [];
        console.log('Invoices loaded:', invoices.length);
        updateInvoicesTable(invoices);
    } catch (error) {
        console.error('Error loading invoices:', error);
        showToast('Error', error.message || 'Failed to load invoices', 'danger');
    }
}

// Update recent invoices table
function updateRecentInvoicesTable(invoices) {
    const table = document.querySelector('#recent-invoices');
    if (!table) {
        console.debug('Recent invoices table not found on this page');
        return;
    }
    
    const tbody = table.querySelector('tbody');
    if (!tbody) {
        console.error('Recent invoices table body not found');
        return;
    }
    
    tbody.innerHTML = '';
    
    if (!invoices || !Array.isArray(invoices) || invoices.length === 0) {
        const tr = document.createElement('tr');
        tr.innerHTML = '<td colspan="6" class="text-center py-4">No recent invoices found</td>';
        tbody.appendChild(tr);
        return;
    }
    
    invoices.forEach(invoice => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>${invoice.invoice_number || 'N/A'}</td>
            <td>${invoice.vendor_id || 'N/A'}</td>
            <td>${formatCurrency(invoice.amount || 0, invoice.currency || 'INR')}</td>
            <td>${formatDate(invoice.date)}</td>
            <td>${getStatusBadge(invoice.status || 'PENDING_SYNC')}</td>
            <td>
                <button class="btn btn-sm btn-outline-primary view-invoice" data-id="${invoice.id}">
                    <i class="bi bi-eye"></i>
                </button>
            </td>
        `;
        tbody.appendChild(tr);
    });
    
    // Add event listeners to view buttons
    document.querySelectorAll('.view-invoice').forEach(btn => {
        btn.addEventListener('click', () => viewInvoice(btn.dataset.id));
    });
}

// Update invoices table
function updateInvoicesTable(invoices) {
    console.log('Updating invoices table with:', invoices);
    const table = document.querySelector('#invoice-table');
    if (!table) {
        console.debug('Invoices table not found on this page');
        return;
    }
    
    const tbody = table.querySelector('tbody');
    if (!tbody) {
        console.error('Invoices table body not found');
        return;
    }
    
    tbody.innerHTML = '';
    
    if (!invoices || !Array.isArray(invoices) || invoices.length === 0) {
        console.log('No invoices to display');
        const tr = document.createElement('tr');
        tr.innerHTML = '<td colspan="8" class="text-center py-4">No invoices found. Click the "Add Invoice" button to create one.</td>';
        tbody.appendChild(tr);
        return;
    }
    
    console.log('Displaying', invoices.length, 'invoices in the table'); // Debug log
    
    invoices.forEach(invoice => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>
                <input type="checkbox" class="form-check-input invoice-checkbox" data-id="${invoice.id}" ${invoice.status === 'SYNCED' ? 'disabled' : ''}>
            </td>
            <td>${invoice.invoice_number || 'N/A'}</td>
            <td>${invoice.vendor_id || 'N/A'}</td>
            <td>${formatDate(invoice.date)}</td>
            <td>${formatCurrency(invoice.amount || 0, invoice.currency || 'INR')}</td>
            <td>${invoice.currency || 'INR'}</td>
            <td>${getStatusBadge(invoice.status || 'PENDING_SYNC')}</td>
            <td>${formatDateTime(invoice.updated_at || invoice.created_at)}</td>
            <td>
                <div class="btn-group btn-group-sm">
                    <button class="btn btn-outline-primary view-invoice" data-id="${invoice.id}" title="View">
                        <i class="bi bi-eye"></i>
                    </button>
                    <button class="btn btn-outline-secondary edit-invoice" data-id="${invoice.id}" title="Edit">
                        <i class="bi bi-pencil"></i>
                    </button>
                    <button class="btn btn-outline-danger delete-invoice" data-id="${invoice.id}" title="Delete">
                        <i class="bi bi-trash"></i>
                    </button>
                </div>
            </td>
        `;
        tbody.appendChild(tr);
    });
    
    // Add event listeners
    document.querySelectorAll('.view-invoice').forEach(btn => {
        btn.addEventListener('click', () => viewInvoice(btn.dataset.id));
    });
    
    document.querySelectorAll('.edit-invoice').forEach(btn => {
        btn.addEventListener('click', () => editInvoice(btn.dataset.id));
    });
    
    document.querySelectorAll('.delete-invoice').forEach(btn => {
        btn.addEventListener('click', () => confirmDeleteInvoice(btn.dataset.id));
    });
    
    // Add event listeners for checkboxes
    document.querySelectorAll('.invoice-checkbox').forEach(checkbox => {
        checkbox.addEventListener('change', updateSyncSelectedButton);
    });
    
    updateSyncSelectedButton();
}

// Update sync selected button state
function updateSyncSelectedButton() {
    const checkedBoxes = document.querySelectorAll('.invoice-checkbox:checked');
    const syncButton = document.getElementById('btn-sync-selected');
    
    if (syncButton) {
        syncButton.disabled = checkedBoxes.length === 0;
        if (checkedBoxes.length > 0) {
            syncButton.innerHTML = `<i class="bi bi-arrow-repeat me-1"></i> Sync Selected (${checkedBoxes.length})`;
        } else {
            syncButton.innerHTML = '<i class="bi bi-arrow-repeat me-1"></i> Sync Selected';
        }
    }
}

// Sync selected invoices
async function syncSelectedInvoices() {
    const checkedBoxes = document.querySelectorAll('.invoice-checkbox:checked');
    
    if (checkedBoxes.length === 0) {
        showToast('Info', 'No invoices selected for sync', 'info');
        return;
    }
    
    const selectedIds = Array.from(checkedBoxes).map(cb => cb.dataset.id);
    const selectedInvoices = invoices.filter(inv => selectedIds.includes(inv.id));
    
    const confirmSync = confirm(`Are you sure you want to sync ${selectedIds.length} selected invoice(s) with SAP?`);
    if (!confirmSync) return;
    
    const syncButton = document.getElementById('btn-sync-selected');
    const originalText = syncButton.innerHTML;
    
    try {
        // Show loading state
        syncButton.disabled = true;
        syncButton.innerHTML = '<span class="spinner-border spinner-border-sm me-1" role="status" aria-hidden="true"></span> Syncing...';
        
        // Call the selective sync API
        const response = await fetch(`${API_BASE_URL}/sync`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json'
            },
            body: JSON.stringify({
                invoice_ids: selectedIds
            })
        });
        
        const data = await response.json();
        
        if (!response.ok) {
            throw new Error(data.message || `Failed to sync invoices: ${response.statusText}`);
        }
        
        // Show success message
        const message = data.status === 'partial'
            ? `Sync completed with ${data.error_count || 0} error(s). ${data.synced_count || 0} invoice(s) synced.`
            : data.message || `Successfully synced ${data.synced_count || 0} invoice(s) to SAP`;
            
        showToast(
            data.status === 'partial' ? 'Partial Success' : 'Success', 
            message, 
            data.status === 'partial' ? 'warning' : 'success'
        );
        
        // Refresh data and uncheck all boxes
        await Promise.all([
            loadDashboard(),
            loadInvoices()
        ]);
        
        // Uncheck all checkboxes
        document.getElementById('selectAll').checked = false;
        
    } catch (error) {
        console.error('Error syncing selected invoices:', error);
        showToast('Sync Failed', error.message || 'Failed to sync selected invoices', 'danger');
    } finally {
        // Reset button state
        syncButton.disabled = false;
        syncButton.innerHTML = originalText;
    }
}

// Show specific section
function showSection(sectionName) {
    console.log('Showing section:', sectionName);
    
    // Hide all sections
    const sections = ['dashboard-section', 'analytics-section', 'invoice-section', 'deleted-invoices-section'];
    sections.forEach(section => {
        const element = document.getElementById(section);
        if (element) {
            element.style.display = 'none';
            console.log('Hiding section:', section);
        }
    });
    
    // Show selected section - fix for invoices section
    let sectionId = sectionName === 'invoices' ? 'invoice-section' : `${sectionName}-section`;
    const selectedSection = document.getElementById(sectionId);
    console.log('Selected section element:', selectedSection);
    if (selectedSection) {
        selectedSection.style.display = 'block';
        console.log('Showing section:', sectionId);
    } else {
        console.error('Section not found:', sectionId);
    }
    
    // Update nav links
    document.querySelectorAll('.nav-link').forEach(link => {
        link.classList.remove('active');
    });
    
    const activeLink = document.querySelector(`[onclick="showSection('${sectionName}')"]`);
    if (activeLink) {
        activeLink.classList.add('active');
    }
    
    // Load section-specific data
    if (sectionName === 'dashboard') {
        loadDashboard();
    } else if (sectionName === 'analytics') {
        loadAnalytics();
    } else if (sectionName === 'invoices') {
        console.log('Loading invoices...');
        loadInvoices();
    } else if (sectionName === 'deleted-invoices') {
        loadDeletedInvoices();
    }
}

// Load analytics dashboard
async function loadAnalytics() {
    try {
        // First load invoices if not already loaded
        if (!invoices || invoices.length === 0) {
            const response = await fetch(`${API_BASE_URL}/invoices`);
            const result = await response.json();
            
            if (result.status === 'success') {
                invoices = result.data || [];
            }
        }
        
        if (!invoices || invoices.length === 0) {
            showToast('No Data', 'No invoice data available for analytics', 'warning');
            return;
        }
        
        // Calculate statistics
        const stats = calculateAnalytics(invoices);
        
        // Update tables
        updateVendorTable(stats);
        updateOutstandingTable(stats);
        
        // Update sync statistics
        updateSyncStats(stats);
    } catch (error) {
        console.error('Error loading analytics:', error);
        showToast('Error', 'Failed to load analytics data', 'danger');
    }
}


// Calculate analytics statistics
function calculateAnalytics(invoices) {
    const stats = {
        total: invoices.length,
        synced: invoices.filter(inv => inv.status === 'SYNCED').length,
        pending: invoices.filter(inv => inv.status === 'PENDING_SYNC').length,
        error: invoices.filter(inv => inv.status === 'ERROR').length,
        totalAmount: invoices.reduce((sum, inv) => sum + (inv.amount || 0), 0),
        syncedAmount: invoices.filter(inv => inv.status === 'SYNCED').reduce((sum, inv) => sum + (inv.amount || 0), 0),
        pendingAmount: invoices.filter(inv => inv.status === 'PENDING_SYNC').reduce((sum, inv) => sum + (inv.amount || 0), 0),
        vendors: {},
        monthlyData: {},
        outstanding: []
    };
    
    // Calculate vendor statistics
    invoices.forEach(inv => {
        const vendor = inv.vendor_id || 'Unknown';
        if (!stats.vendors[vendor]) {
            stats.vendors[vendor] = {
                count: 0,
                totalAmount: 0,
                synced: 0
            };
        }
        stats.vendors[vendor].count++;
        stats.vendors[vendor].totalAmount += inv.amount || 0;
        if (inv.status === 'SYNCED') {
            stats.vendors[vendor].synced++;
        }
    });
    
    // Calculate monthly revenue
    invoices.forEach(inv => {
        if (inv.date) {
            const month = inv.date.substring(0, 7); // YYYY-MM
            if (!stats.monthlyData[month]) {
                stats.monthlyData[month] = 0;
            }
            stats.monthlyData[month] += inv.amount || 0;
        }
    });
    
    // Find outstanding invoices (pending + error)
    stats.outstanding = invoices.filter(inv => 
        inv.status === 'PENDING_SYNC' || inv.status === 'ERROR'
    ).sort((a, b) => new Date(a.due_date) - new Date(b.due_date));
    
    return stats;
}


// Update 3D Status Chart
function update3DStatusChart(stats) {
    const container = document.getElementById('status-3d-chart');
    container.innerHTML = ''; // Clear previous content
    
    // Create scene
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(75, container.clientWidth / container.clientHeight, 0.1, 1000);
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(container.clientWidth, container.clientHeight);
    container.appendChild(renderer.domElement);
    
    // Add lights
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
    scene.add(ambientLight);
    const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
    directionalLight.position.set(10, 10, 5);
    scene.add(directionalLight);
    
    // Create 3D bars for status
    const data = [
        { label: 'Synced', value: stats.synced, color: 0x28a745 },
        { label: 'Pending', value: stats.pending, color: 0xffc107 },
        { label: 'Error', value: stats.error, color: 0xdc3545 }
    ];
    
    const maxValue = Math.max(...data.map(d => d.value), 1);
    
    data.forEach((item, index) => {
        const height = (item.value / maxValue) * 3;
        const geometry = new THREE.BoxGeometry(0.8, height, 0.8);
        const material = new THREE.MeshPhongMaterial({ 
            color: item.color,
            emissive: item.color,
            emissiveIntensity: 0.2
        });
        const cube = new THREE.Mesh(geometry, material);
        cube.position.x = (index - 1) * 1.5;
        cube.position.y = height / 2;
        scene.add(cube);
        
        // Add label
        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d');
        canvas.width = 256;
        canvas.height = 64;
        context.fillStyle = '#ffffff';
        context.font = '20px Arial';
        context.textAlign = 'center';
        context.fillText(item.label, 128, 30);
        context.fillText(item.value.toString(), 128, 50);
        
        const texture = new THREE.CanvasTexture(canvas);
        const spriteMaterial = new THREE.SpriteMaterial({ map: texture });
        const sprite = new THREE.Sprite(spriteMaterial);
        sprite.position.set((index - 1) * 1.5, -0.5, 0);
        sprite.scale.set(1, 0.25, 1);
        scene.add(sprite);
    });
    
    camera.position.set(0, 2, 5);
    
    // Add controls
    const controls = new THREE.OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    
    // Animation loop
    function animate() {
        requestAnimationFrame(animate);
        controls.update();
        renderer.render(scene, camera);
    }
    animate();
    
    // Handle resize
    window.addEventListener('resize', () => {
        camera.aspect = container.clientWidth / container.clientHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(container.clientWidth, container.clientHeight);
    });
}

// Update 3D Revenue Chart
function update3DRevenueChart(stats) {
    const container = document.getElementById('revenue-3d-chart');
    container.innerHTML = '';
    
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(75, container.clientWidth / container.clientHeight, 0.1, 1000);
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(container.clientWidth, container.clientHeight);
    container.appendChild(renderer.domElement);
    
    // Add lights
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
    scene.add(ambientLight);
    const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
    directionalLight.position.set(10, 10, 5);
    scene.add(directionalLight);
    
    // Create 3D surface chart for monthly revenue
    const sortedMonths = Object.keys(stats.monthlyData).sort();
    const maxValue = Math.max(...Object.values(stats.monthlyData), 1);
    
    // Create grid of points for surface
    const geometry = new THREE.BufferGeometry();
    const vertices = [];
    const colors = [];
    
    sortedMonths.forEach((month, x) => {
        const value = stats.monthlyData[month];
        const y = (value / maxValue) * 3;
        vertices.push(x - sortedMonths.length / 2, y, 0);
        
        // Color based on value
        const hue = (1 - value / maxValue) * 0.3; // From green to red
        const color = new THREE.Color().setHSL(hue, 0.7, 0.5);
        colors.push(color.r, color.g, color.b);
    });
    
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    
    const material = new THREE.LineBasicMaterial({ vertexColors: true, linewidth: 3 });
    const line = new THREE.Line(geometry, material);
    scene.add(line);
    
    // Add bars
    sortedMonths.forEach((month, index) => {
        const value = stats.monthlyData[month];
        const height = (value / maxValue) * 3;
        const barGeometry = new THREE.BoxGeometry(0.3, height, 0.3);
        const hue = (1 - value / maxValue) * 0.3;
        const barMaterial = new THREE.MeshPhongMaterial({ 
            color: new THREE.Color().setHSL(hue, 0.7, 0.5),
            emissive: new THREE.Color().setHSL(hue, 0.7, 0.3),
            emissiveIntensity: 0.3
        });
        const bar = new THREE.Mesh(barGeometry, barMaterial);
        bar.position.x = index - sortedMonths.length / 2;
        bar.position.y = height / 2;
        scene.add(bar);
        
        // Add month label
        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d');
        canvas.width = 256;
        canvas.height = 32;
        context.fillStyle = '#ffffff';
        context.font = '12px Arial';
        context.textAlign = 'center';
        context.fillText(month, 128, 20);
        
        const texture = new THREE.CanvasTexture(canvas);
        const spriteMaterial = new THREE.SpriteMaterial({ map: texture });
        const sprite = new THREE.Sprite(spriteMaterial);
        sprite.position.set(index - sortedMonths.length / 2, -0.3, 0);
        sprite.scale.set(0.8, 0.1, 1);
        scene.add(sprite);
    });
    
    camera.position.set(0, 2, 8);
    
    const controls = new THREE.OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    
    function animate() {
        requestAnimationFrame(animate);
        controls.update();
        renderer.render(scene, camera);
    }
    animate();
    
    window.addEventListener('resize', () => {
        camera.aspect = container.clientWidth / container.clientHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(container.clientWidth, container.clientHeight);
    });
}

// Update 3D Invoice Flow Visualization
function update3DInvoiceFlow(stats) {
    const container = document.getElementById('invoice-flow-3d');
    container.innerHTML = '';
    
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(75, container.clientWidth / container.clientHeight, 0.1, 1000);
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(container.clientWidth, container.clientHeight);
    container.appendChild(renderer.domElement);
    
    // Add lights
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
    scene.add(ambientLight);
    const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
    directionalLight.position.set(10, 10, 5);
    scene.add(directionalLight);
    
    // Create invoice flow visualization
    const invoiceData = invoices.slice(0, 20); // Limit to 20 for performance
    
    // Create nodes for each invoice
    const nodes = [];
    invoiceData.forEach((invoice, index) => {
        const x = (Math.random() - 0.5) * 8;
        const y = (Math.random() - 0.5) * 4;
        const z = (Math.random() - 0.5) * 4;
        
        let color, size;
        switch(invoice.status) {
            case 'SYNCED':
                color = 0x28a745;
                size = 0.3;
                break;
            case 'PENDING_SYNC':
                color = 0xffc107;
                size = 0.25;
                break;
            case 'ERROR':
                color = 0xdc3545;
                size = 0.2;
                break;
            default:
                color = 0x6c757d;
                size = 0.2;
        }
        
        const geometry = new THREE.SphereGeometry(size, 16, 16);
        const material = new THREE.MeshPhongMaterial({ 
            color: color,
            emissive: color,
            emissiveIntensity: 0.3
        });
        const sphere = new THREE.Mesh(geometry, material);
        sphere.position.set(x, y, z);
        scene.add(sphere);
        
        nodes.push({ mesh: sphere, invoice: invoice });
        
        // Add connecting lines for related invoices (same vendor)
        if (index > 0) {
            const relatedInvoices = invoiceData.filter(inv => inv.vendor_id === invoice.vendor_id);
            relatedInvoices.forEach(relatedInv => {
                const relatedNode = nodes.find(n => n.invoice.id === relatedInv.id);
                if (relatedNode && relatedNode !== nodes[nodes.length - 1]) {
                    const lineGeometry = new THREE.BufferGeometry().setFromPoints([
                        sphere.position,
                        relatedNode.mesh.position
                    ]);
                    const lineMaterial = new THREE.LineBasicMaterial({ 
                        color: 0x007bff, 
                        opacity: 0.3, 
                        transparent: true 
                    });
                    const line = new THREE.Line(lineGeometry, lineMaterial);
                    scene.add(line);
                }
            });
        }
    });
    
    // Add floating particles for effect
    const particlesGeometry = new THREE.BufferGeometry();
    const particlesCnt = 500;
    const posArray = new Float32Array(particlesCnt * 3);
    
    for(let i = 0; i < particlesCnt * 3; i++) {
        posArray[i] = (Math.random() - 0.5) * 10;
    }
    
    particlesGeometry.setAttribute('position', new THREE.Float32BufferAttribute(posArray, 3));
    const particlesMaterial = new THREE.PointsMaterial({
        size: 0.02,
        color: 0x007bff,
        transparent: true,
        opacity: 0.6
    });
    const particlesMesh = new THREE.Points(particlesGeometry, particlesMaterial);
    scene.add(particlesMesh);
    
    camera.position.set(0, 0, 10);
    
    const controls = new THREE.OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    
    function animate() {
        requestAnimationFrame(animate);
        controls.update();
        
        // Rotate particles
        particlesMesh.rotation.y += 0.001;
        
        // Float effect for nodes
        nodes.forEach((node, index) => {
            node.mesh.position.y += Math.sin(Date.now() * 0.001 + index) * 0.002;
        });
        
        renderer.render(scene, camera);
    }
    animate();
    
    window.addEventListener('resize', () => {
        camera.aspect = container.clientWidth / container.clientHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(container.clientWidth, container.clientHeight);
    });
}

// Update 2D Status Chart (fallback)
function update2DStatusChart(stats) {
    const ctx = document.getElementById('status-chart');
    if (!ctx) return;
    
    // Destroy existing chart if it exists
    if (window.statusChart) {
        window.statusChart.destroy();
    }
    
    window.statusChart = new Chart(ctx.getContext('2d'), {
        type: 'doughnut',
        data: {
            labels: ['Synced', 'Pending', 'Error'],
            datasets: [{
                data: [stats.synced, stats.pending, stats.error],
                backgroundColor: [
                    '#28a745',
                    '#ffc107',
                    '#dc3545'
                ],
                borderWidth: 0
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'bottom'
                }
            }
        }
    });
}

// Update 2D Revenue Chart (fallback)
function update2DRevenueChart(stats) {
    const ctx = document.getElementById('revenue-chart');
    if (!ctx) return;
    
    // Destroy existing chart if it exists
    if (window.revenueChart) {
        window.revenueChart.destroy();
    }
    
    const sortedMonths = Object.keys(stats.monthlyData).sort();
    
    window.revenueChart = new Chart(ctx.getContext('2d'), {
        type: 'bar',
        data: {
            labels: sortedMonths,
            datasets: [{
                label: 'Monthly Revenue',
                data: sortedMonths.map(month => stats.monthlyData[month]),
                backgroundColor: sortedMonths.map(month => {
                    const value = stats.monthlyData[month];
                    const maxValue = Math.max(...Object.values(stats.monthlyData), 1);
                    const hue = (1 - value / maxValue) * 0.3;
                    return `hsl(${hue * 360}, 70%, 50%)`;
                }),
                borderWidth: 2,
                borderColor: '#007bff'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: false
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: {
                        callback: function(value) {
                            return '₹' + value.toLocaleString();
                        }
                    }
                }
            }
        }
    });
}

// Update 2D Flow Chart (fallback)
function update2DFlowChart(stats) {
    const ctx = document.getElementById('flow-chart');
    if (!ctx) return;
    
    // Destroy existing chart if it exists
    if (window.flowChart) {
        window.flowChart.destroy();
    }
    
    // Create a bubble chart showing invoice relationships
    const vendorData = Object.entries(stats.vendors).map(([vendor, data]) => ({
        x: data.count,
        y: data.synced,
        r: Math.sqrt(data.totalAmount) / 100,
        label: vendor
    }));
    
    window.flowChart = new Chart(ctx.getContext('2d'), {
        type: 'bubble',
        data: {
            datasets: [{
                label: 'Vendor Invoice Analysis',
                data: vendorData,
                backgroundColor: 'rgba(0, 123, 255, 0.6)',
                borderColor: '#007bff',
                borderWidth: 2
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: false
                },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            const data = context.raw;
                            return `${data.label}: ${data.count} invoices, ${data.synced} synced, ₹${data.totalAmount.toLocaleString()}`;
                        }
                    }
                }
            },
            scales: {
                x: {
                    title: {
                        display: true,
                        text: 'Total Invoices'
                    },
                    beginAtZero: true
                },
                y: {
                    title: {
                        display: true,
                        text: 'Synced Invoices'
                    },
                    beginAtZero: true
                }
            }
        }
    });
}

// Update vendor summary table
function updateVendorTable(stats) {
    const tbody = document.querySelector('#vendor-summary-table tbody');
    tbody.innerHTML = '';
    
    Object.entries(stats.vendors).forEach(([vendor, data]) => {
        const syncRate = data.count > 0 ? ((data.synced / data.count) * 100).toFixed(1) : 0;
        const row = tbody.insertRow();
        row.innerHTML = `
            <td>${vendor}</td>
            <td>${data.count}</td>
            <td>₹${data.totalAmount.toLocaleString()}</td>
            <td>
                <div class="progress" style="height: 20px;">
                    <div class="progress-bar ${syncRate >= 80 ? 'bg-success' : syncRate >= 50 ? 'bg-warning' : 'bg-danger'}" 
                         style="width: ${syncRate}%">${syncRate}%</div>
                </div>
            </td>
        `;
    });
}

// Update outstanding invoices table
function updateOutstandingTable(stats) {
    const tbody = document.querySelector('#outstanding-table tbody');
    tbody.innerHTML = '';
    
    stats.outstanding.slice(0, 10).forEach(inv => {
        const row = tbody.insertRow();
        const isOverdue = new Date(inv.due_date) < new Date();
        row.innerHTML = `
            <td>${inv.invoice_number}</td>
            <td>${inv.vendor_id}</td>
            <td>₹${(inv.amount || 0).toLocaleString()}</td>
            <td class="${isOverdue ? 'text-danger' : ''}">${formatDate(inv.due_date)}</td>
            <td>${getStatusBadge(inv.status)}</td>
        `;
    });
}

// Update sync statistics
function updateSyncStats(stats) {
    const successRate = stats.total > 0 ? ((stats.synced / stats.total) * 100).toFixed(1) : 0;
    document.getElementById('sync-success-rate').textContent = successRate + '%';
    document.getElementById('total-sync-attempts').textContent = stats.total;
    document.getElementById('avg-sync-time').textContent = '2.3s'; // Mock data
}

// Show invoice modal
function showInvoiceModal(invoice = null) {
    const modal = document.getElementById('invoiceModal');
    if (!modal) {
        console.error('Modal element not found');
        return;
    }
    
    const modalTitle = document.getElementById('modalTitle');
    const form = document.getElementById('invoiceForm');
    const formErrors = document.getElementById('formErrors');
    
    // Reset form
    if (form) {
        form.reset();
    }
    if (formErrors) {
        formErrors.style.display = 'none';
    }
    
    if (invoice) {
        // Edit mode
        if (modalTitle) modalTitle.textContent = 'Edit Invoice';
        
        const invoiceId = document.getElementById('invoiceId');
        const invoiceNumber = document.getElementById('invoiceNumber');
        const vendorId = document.getElementById('vendorId');
        const invoiceDate = document.getElementById('invoiceDate');
        const dueDate = document.getElementById('dueDate');
        const amount = document.getElementById('amount');
        const taxAmount = document.getElementById('taxAmount');
        const totalAmount = document.getElementById('totalAmount');
        const currency = document.getElementById('currency');
        const description = document.getElementById('description');
        
        if (invoiceId) invoiceId.value = invoice.id || '';
        if (invoiceNumber) invoiceNumber.value = invoice.invoice_number || '';
        if (vendorId) vendorId.value = invoice.vendor_id || '';
        if (invoiceDate) invoiceDate.value = formatDateForInput(invoice.date);
        if (dueDate) dueDate.value = formatDateForInput(invoice.due_date);
        if (amount) amount.value = invoice.amount || '';
        if (taxAmount) taxAmount.value = invoice.tax_amount || '';
        if (totalAmount) totalAmount.value = (parseFloat(invoice.amount || 0) + parseFloat(invoice.tax_amount || 0)).toFixed(2);
        if (currency) currency.value = invoice.currency || 'INR';
        if (description) description.value = invoice.description || '';
    } else {
        // Add mode
        if (modalTitle) modalTitle.textContent = 'Add New Invoice';
        
        const invoiceId = document.getElementById('invoiceId');
        const invoiceDate = document.getElementById('invoiceDate');
        const dueDate = document.getElementById('dueDate');
        
        if (invoiceId) invoiceId.value = '';
        if (invoiceDate) invoiceDate.value = new Date().toISOString().split('T')[0];
        
        // Set default due date to 30 days from now
        const dueDateObj = new Date();
        dueDateObj.setDate(dueDateObj.getDate() + 30);
        if (dueDate) dueDate.value = dueDateObj.toISOString().split('T')[0];
        
        // Trigger calculation for total amount
        calculateTotal();
    }
    
    // Show modal
    try {
        const modalInstance = new bootstrap.Modal(modal);
        modalInstance.show();
    } catch (error) {
        console.error('Error showing modal:', error);
        showToast('Error', 'Failed to open invoice modal', 'danger');
    }
}

// Save invoice
async function saveInvoice() {
    const form = document.getElementById('invoiceForm');
    const formData = {
        invoice_number: document.getElementById('invoiceNumber').value.trim(),
        vendor_id: document.getElementById('vendorId').value.trim(),
        date: document.getElementById('invoiceDate').value,
        due_date: document.getElementById('dueDate').value || null,
        amount: parseFloat(document.getElementById('amount').value) || 0,
        tax_amount: parseFloat(document.getElementById('taxAmount').value) || 0,
        currency: document.getElementById('currency').value,
        description: document.getElementById('description').value.trim()
    };
    
    const invoiceId = document.getElementById('invoiceId').value;
    const isEdit = !!invoiceId;
    const saveButton = document.getElementById('btnSaveInvoice');
    const originalButtonText = saveButton.innerHTML;
    
    try {
        // Show loading state
        saveButton.disabled = true;
        saveButton.innerHTML = '<span class="spinner-border spinner-border-sm me-1" role="status" aria-hidden="true"></span> Saving...';
        
        let response;
        
        if (isEdit) {
            // Update existing invoice
            response = await fetch(`${API_BASE_URL}/invoices/${invoiceId}`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json'
                },
                body: JSON.stringify(formData)
            });
        } else {
            // Create new invoice
            console.log('Sending request to create invoice:', formData); // Debug log
            response = await fetch(`${API_BASE_URL}/invoices`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json'
                },
                body: JSON.stringify(formData)
            });
        }
        
        const data = await response.json();
        console.log('API Response:', data); // Debug log
        
        if (!response.ok) {
            // Handle validation errors
            if (data.errors && Array.isArray(data.errors)) {
                throw new Error(`Validation failed: ${data.errors.join(', ')}`);
            }
            throw new Error(data.message || `Failed to save invoice: ${response.statusText}`);
        }
        
        // Close modal
        const modal = bootstrap.Modal.getInstance(document.getElementById('invoiceModal'));
        if (modal) modal.hide();
        
        // Show success message
        showToast('Success', `Invoice ${isEdit ? 'updated' : 'created'} successfully`, 'success');
        
        // Refresh data
        await Promise.all([
            loadDashboard(),
            loadInvoices()
        ]);
        
    } catch (error) {
        console.error('Error saving invoice:', error);
        
        // Show error message in form
        const errorElement = document.getElementById('formErrors');
        if (errorElement) {
            errorElement.textContent = error.message || 'An error occurred while saving the invoice';
            errorElement.style.display = 'block';
            
            // Scroll to error message
            errorElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
        } else {
            // Fallback to toast if form error element not found
            showToast('Error', error.message || 'Failed to save invoice', 'danger');
        }
    } finally {
        // Reset button state
        if (saveButton) {
            saveButton.disabled = false;
            saveButton.innerHTML = originalButtonText;
        }
    }
}

// View invoice details
async function viewInvoice(id) {
    try {
        const invoice = invoices.find(i => i.id === id);
        if (!invoice) throw new Error('Invoice not found');
        
        const modal = document.getElementById('viewInvoiceModal');
        const modalBody = document.getElementById('invoiceDetails');
        
        // Format invoice details
        const html = `
            <div class="row mb-4">
                <div class="col-md-6">
                    <h4>Invoice #${invoice.invoice_number}</h4>
                    <p class="text-muted">Vendor ID: ${invoice.vendor_id}</p>
                </div>
                <div class="col-md-6 text-md-end">
                    ${getStatusBadge(invoice.status || 'PENDING_SYNC', 'h5')}
                    <p class="text-muted mb-0">Created: ${formatDateTime(invoice.created_at)}</p>
                    ${invoice.updated_at ? `<p class="text-muted">Last Updated: ${formatDateTime(invoice.updated_at)}</p>` : ''}
                </div>
            </div>
            
            <div class="row mb-4">
                <div class="col-md-6">
                    <h6>Invoice Details</h6>
                    <table class="table table-sm">
                        <tr>
                            <th>Invoice Date:</th>
                            <td>${formatDate(invoice.date)}</td>
                        </tr>
                        ${invoice.due_date ? `
                        <tr>
                            <th>Due Date:</th>
                            <td>${formatDate(invoice.due_date)}</td>
                        </tr>
                        ` : ''}
                        <tr>
                            <th>Currency:</th>
                            <td>${invoice.currency || 'INR'}</td>
                        </tr>
                    </table>
                </div>
                <div class="col-md-6">
                    <h6>Amount Details</h6>
                    <table class="table table-sm">
                        <tr>
                            <th>Subtotal:</th>
                            <td class="text-end">${formatCurrency(invoice.amount || 0, invoice.currency || 'INR')}</td>
                        </tr>
                        <tr>
                            <th>Tax:</th>
                            <td class="text-end">${formatCurrency(invoice.tax_amount || 0, invoice.currency || 'INR')}</td>
                        </tr>
                        <tr class="table-active">
                            <th>Total:</th>
                            <th class="text-end">${formatCurrency((parseFloat(invoice.amount || 0) + parseFloat(invoice.tax_amount || 0)), invoice.currency || 'INR')}</th>
                        </tr>
                    </table>
                </div>
            </div>
            
            ${invoice.description ? `
            <div class="mb-4">
                <h6>Description</h6>
                <p>${invoice.description}</p>
            </div>
            ` : ''}
            
            <div class="d-flex justify-content-end">
                <button class="btn btn-primary me-2" onclick="editInvoice('${invoice.id}')">
                    <i class="bi bi-pencil me-1"></i> Edit
                </button>
                <button class="btn btn-outline-secondary" data-bs-dismiss="modal">
                    <i class="bi bi-x-lg me-1"></i> Close
                </button>
            </div>
        `;
        
        modalBody.innerHTML = html;
        
        // Show modal
        const modalInstance = new bootstrap.Modal(modal);
        modalInstance.show();
        
    } catch (error) {
        console.error('Error viewing invoice:', error);
        showToast('Error', 'Failed to load invoice details', 'danger');
    }
}

// Edit invoice
function editInvoice(id) {
    const invoice = invoices.find(i => i.id === id);
    if (invoice) {
        // Close view modal if open
        const viewModal = bootstrap.Modal.getInstance(document.getElementById('viewInvoiceModal'));
        if (viewModal) viewModal.hide();
        
        // Show edit modal
        showInvoiceModal(invoice);
    }
}

// Confirm delete invoice
function confirmDeleteInvoice(id) {
    const invoice = invoices.find(i => i.id === id);
    if (!invoice) return;
    
    Swal.fire({
        title: 'Delete Invoice',
        text: `Are you sure you want to delete invoice #${invoice.invoice_number}?`,
        icon: 'warning',
        showCancelButton: true,
        confirmButtonText: 'Yes, delete it!',
        cancelButtonText: 'Cancel',
        confirmButtonColor: '#d33'
    }).then(async (result) => {
        if (result.isConfirmed) {
            await deleteInvoice(id);
        }
    });
}

// Delete invoice
async function deleteInvoice(id) {
    try {
        const response = await fetch(`${API_BASE_URL}/invoices/${id}`, {
            method: 'DELETE'
        });
        
        if (!response.ok) {
            const data = await response.json();
            throw new Error(data.message || 'Failed to delete invoice');
        }
        
        // Show success message
        showToast('Success', 'Invoice deleted successfully', 'success');
        
        // Refresh data
        loadDashboard();
        loadInvoices();
        
    } catch (error) {
        console.error('Error deleting invoice:', error);
        showToast('Error', error.message || 'Failed to delete invoice', 'danger');
    }
}

// Sync with SAP
async function syncWithSap() {
    const syncButton = document.getElementById('sync-button');
    const syncStatus = document.getElementById('sync-status');
    
    // If sync button doesn't exist, we're probably not on a page with sync functionality
    if (!syncButton) {
        console.debug('Sync button not found on this page');
        return;
    }
    
    const originalText = syncButton.innerHTML;
    
    try {
        console.log('Starting SAP sync...'); // Debug log
        
        // Show loading state
        syncButton.disabled = true;
        syncButton.innerHTML = '<span class="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>Syncing...';
        
        if (syncStatus) {
            syncStatus.textContent = 'Syncing with SAP...';
            syncStatus.className = 'text-warning';
        }
        
        // First, check if there are any pending invoices
        const pendingResponse = await fetch(`${API_BASE_URL}/invoices?status=PENDING_SYNC`);
        const pendingData = await pendingResponse.json();
        
        if (!pendingResponse.ok) {
            throw new Error(pendingData.message || 'Failed to check for pending invoices');
        }
        
        const pendingCount = pendingData.count || 0;
        
        if (pendingCount === 0) {
            showToast('Info', 'No pending invoices to sync', 'info');
            if (syncStatus) {
                syncStatus.textContent = 'No pending invoices';
                syncStatus.className = 'text-info';
            }
            return;
        }
        
        // Show confirmation dialog
        const confirmSync = confirm(`Found ${pendingCount} pending invoice(s). Do you want to sync them with SAP?`);
        if (!confirmSync) {
            if (syncStatus) {
                syncStatus.textContent = 'Sync cancelled';
                syncStatus.className = 'text-muted';
            }
            return;
        }
        
        // Start the sync process
        const response = await fetch(`${API_BASE_URL}/sync`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json'
            }
        });
        
        const data = await response.json();
        console.log('Sync response:', data); // Debug log
        
        if (!response.ok) {
            const errorMsg = data.message || `Failed to sync with SAP: ${response.statusText}`;
            console.error('Sync error:', errorMsg, data); // Debug log
            throw new Error(errorMsg);
        }
        
        // Show success message with details
        const message = data.status === 'partial'
            ? `Sync completed with ${data.error_count || 0} error(s). ${data.synced_count || 0} invoice(s) synced.`
            : data.message || `Successfully synced ${data.synced_count || 0} invoice(s) to SAP`;
            
        showToast(
            data.status === 'partial' ? 'Partial Success' : 'Success', 
            message, 
            data.status === 'partial' ? 'warning' : 'success'
        );
        
        if (syncStatus) {
            syncStatus.textContent = `Last sync: ${new Date().toLocaleTimeString()}`;
            syncStatus.className = data.status === 'partial' ? 'text-warning' : 'text-success';
        }
        
        // Refresh data
        console.log('Refreshing data after sync...'); // Debug log
        await Promise.all([
            loadDashboard(),
            loadInvoices()
        ]);
        
        console.log('Sync completed successfully'); // Debug log
        
    } catch (error) {
        console.error('Error syncing with SAP:', error);
        
        // Show detailed error message
        let errorMessage = error.message || 'Failed to sync with SAP';
        if (error.response) {
            try {
                const errorData = await error.response.json();
                errorMessage = errorData.message || errorMessage;
            } catch (e) {
                console.error('Error parsing error response:', e);
            }
        }
        
        showToast('Sync Failed', errorMessage, 'danger');
        
        if (syncStatus) {
            syncStatus.textContent = 'Sync failed';
            syncStatus.className = 'text-danger';
        }
    } finally {
        // Reset button state
        syncButton.disabled = false;
        syncButton.innerHTML = originalText;
        
        // Reset status after 10 seconds if no further action
        if (syncStatus) {
            setTimeout(() => {
                if (syncStatus.textContent.includes('Last sync:')) {
                    syncStatus.textContent = 'Sync with SAP';
                    syncStatus.className = 'text-muted';
                }
            }, 10000);
        }
    }
}

// Calculate total amount
function calculateTotal() {
    const amount = parseFloat(document.getElementById('amount').value) || 0;
    const tax = parseFloat(document.getElementById('taxAmount').value) || 0;
    const total = amount + tax;
    document.getElementById('totalAmount').value = total.toFixed(2);
}

// Filter invoices based on search and filter criteria
function filterInvoices() {
    const searchTerm = document.getElementById('search-input').value.toLowerCase();
    const statusFilter = document.getElementById('status-filter').value;
    const dateFilter = document.getElementById('date-filter').value;
    
    const filteredInvoices = invoices.filter(invoice => {
        // Search filter
        const matchesSearch = !searchTerm || 
            invoice.invoice_number?.toLowerCase().includes(searchTerm) ||
            invoice.vendor_id?.toLowerCase().includes(searchTerm) ||
            invoice.description?.toLowerCase().includes(searchTerm);
        
        // Status filter
        const matchesStatus = !statusFilter || invoice.status === statusFilter;
        
        // Date filter
        const matchesDate = !dateFilter || invoice.date === dateFilter;
        
        return matchesSearch && matchesStatus && matchesDate;
    });
    
    updateInvoicesTable(filteredInvoices);
    
    // Update result count
    const tbody = document.querySelector('#invoice-table tbody');
    if (filteredInvoices.length === 0 && invoices.length > 0) {
        const tr = document.createElement('tr');
        tr.innerHTML = '<td colspan="8" class="text-center py-4">No invoices match your search criteria.</td>';
        tbody.appendChild(tr);
    }
}

// Clear all filters
function clearFilters() {
    document.getElementById('search-input').value = '';
    document.getElementById('status-filter').value = '';
    document.getElementById('date-filter').value = '';
    updateInvoicesTable(invoices);
}

// Export invoices to CSV
function exportToCSV() {
    const searchTerm = document.getElementById('search-input').value.toLowerCase();
    const statusFilter = document.getElementById('status-filter').value;
    const dateFilter = document.getElementById('date-filter').value;
    
    // Get filtered invoices (same logic as filterInvoices)
    const filteredInvoices = invoices.filter(invoice => {
        const matchesSearch = !searchTerm || 
            invoice.invoice_number?.toLowerCase().includes(searchTerm) ||
            invoice.vendor_id?.toLowerCase().includes(searchTerm) ||
            invoice.description?.toLowerCase().includes(searchTerm);
        const matchesStatus = !statusFilter || invoice.status === statusFilter;
        const matchesDate = !dateFilter || invoice.date === dateFilter;
        return matchesSearch && matchesStatus && matchesDate;
    });
    
    if (filteredInvoices.length === 0) {
        showToast('Export Failed', 'No invoices to export', 'warning');
        return;
    }
    
    // Create CSV content
    const headers = ['Invoice #', 'Vendor ID', 'Date', 'Due Date', 'Amount', 'Tax Amount', 'Currency', 'Description', 'Status', 'Created At'];
    const csvContent = [
        headers.join(','),
        ...filteredInvoices.map(invoice => [
            invoice.invoice_number || '',
            invoice.vendor_id || '',
            invoice.date || '',
            invoice.due_date || '',
            invoice.amount || 0,
            invoice.tax_amount || 0,
            invoice.currency || '',
            `"${(invoice.description || '').replace(/"/g, '""')}"`, // Escape quotes
            invoice.status || '',
            invoice.created_at || ''
        ].join(','))
    ].join('\n');
    
    // Create download link
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `invoices_${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
    
    showToast('Export Successful', `Exported ${filteredInvoices.length} invoices to CSV`, 'success');
}

// Show toast notification
function showToast(title, message, type = 'info') {
    const toastTitle = document.getElementById('toastTitle');
    const toastMessage = document.getElementById('toastMessage');
    const toast = new bootstrap.Toast(document.getElementById('syncToast'));
    
    // Set title and message
    toastTitle.textContent = title;
    toastMessage.textContent = message;
    
    // Set toast color based on type
    const toastElement = document.getElementById('syncToast');
    toastElement.classList.remove('bg-success', 'bg-danger', 'bg-warning', 'bg-info');
    
    switch (type) {
        case 'success':
            toastElement.classList.add('bg-success', 'text-white');
            break;
        case 'error':
            toastElement.classList.add('bg-danger', 'text-white');
            break;
        case 'warning':
            toastElement.classList.add('bg-warning');
            break;
        default:
            toastElement.classList.add('bg-info', 'text-white');
    }
    
    // Show toast
    toast.show();
}

// Format date
function formatDate(dateString) {
    if (!dateString) return 'N/A';
    
    const options = { year: 'numeric', month: 'short', day: 'numeric' };
    return new Date(dateString).toLocaleDateString(undefined, options);
}

// Format date for input field
function formatDateForInput(dateString) {
    if (!dateString) return '';
    
    const date = new Date(dateString);
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    
    return `${year}-${month}-${day}`;
}

// Format date and time
function formatDateTime(dateTimeString) {
    if (!dateTimeString) return 'N/A';
    
    const options = { 
        year: 'numeric', 
        month: 'short', 
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
    };
    
    return new Date(dateTimeString).toLocaleString(undefined, options);
}

// Format currency
function formatCurrency(amount, currency = 'INR') {
    return new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: currency,
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    }).format(amount);
}

// Get status badge HTML
function getStatusBadge(status, heading = 'span') {
    let badgeClass = 'badge ';
    let statusText = status;
    
    switch (status) {
        case 'SYNCED':
            badgeClass += 'bg-success';
            statusText = 'Synced';
            break;
        case 'PENDING_SYNC':
            badgeClass += 'bg-warning text-dark';
            statusText = 'Pending Sync';
            break;
        case 'ERROR':
            badgeClass += 'bg-danger';
            statusText = 'Error';
            break;
        default:
            badgeClass += 'bg-secondary';
    }
    
    return `<${heading} class="${badgeClass}">${statusText}</${heading}>`;
}
