/**
 * Smart field mapping service with automatic suggestions
 */

/**
 * Common field name variations for different ERP entities
 */
const FIELD_MAPPINGS = {
  // Product/Inventory fields
  name: ['name', 'product name', 'item name', 'product_name', 'itemname', 'title', 'productname'],
  sku: ['sku', 'item code', 'product code', 'code', 'item_code', 'product_code', 'itemcode'],
  category: ['category', 'product category', 'type', 'product_category', 'item_category'],
  description: ['description', 'desc', 'details', 'product description', 'product_description'],
  brand: ['brand', 'manufacturer', 'make', 'brand name', 'brand_name'],
  unitOfMeasurement: ['unit', 'uom', 'unit of measurement', 'unit_of_measurement', 'measurement unit'],
  purchasePrice: ['purchase price', 'cost', 'cost price', 'purchase_price', 'cost_price', 'rate', 'buying price'],
  sellingPrice: ['selling price', 'price', 'sale price', 'selling_price', 'sale_price', 'mrp', 'retail price'],
  quantity: ['quantity', 'qty', 'stock', 'stock quantity', 'quantity_on_hand', 'available', 'available_quantity'],
  minimumStockLevel: ['minimum stock', 'min stock', 'reorder level', 'minimum_stock', 'min_stock', 'reorder_level'],
  supplier: ['supplier', 'vendor', 'supplier name', 'vendor name', 'supplier_name', 'vendor_name'],
  warehouse: ['warehouse', 'location', 'storage', 'warehouse location', 'warehouse_location', 'store'],
};

/**
 * Suggests field mappings based on incoming field names
 */
function suggestFieldMapping(incomingFields, entityType = 'PRODUCT') {
  const suggestions = {};
  const mappingRules = FIELD_MAPPINGS;
  
  incomingFields.forEach((incomingField) => {
    const normalizedIncoming = incomingField.toLowerCase().trim();
    
    // Try to find a match in our mapping rules
    for (const [targetField, variations] of Object.entries(mappingRules)) {
      const matchFound = variations.some((variation) => {
        // Exact match
        if (normalizedIncoming === variation) return true;
        
        // Contains match (for fields like "Product Name (EN)")
        if (normalizedIncoming.includes(variation)) return true;
        
        // Fuzzy match (remove spaces, underscores, dashes)
        const cleanIncoming = normalizedIncoming.replace(/[\s_-]/g, '');
        const cleanVariation = variation.replace(/[\s_-]/g, '');
        if (cleanIncoming === cleanVariation) return true;
        
        return false;
      });
      
      if (matchFound && !suggestions[incomingField]) {
        suggestions[incomingField] = {
          suggested: targetField,
          confidence: calculateConfidence(normalizedIncoming, variations),
        };
        break; // Use first match
      }
    }
    
    // If no match found, mark as unmapped
    if (!suggestions[incomingField]) {
      suggestions[incomingField] = {
        suggested: null,
        confidence: 0,
      };
    }
  });
  
  return suggestions;
}

/**
 * Calculates confidence score for a field mapping
 */
function calculateConfidence(incomingField, variations) {
  const normalized = incomingField.toLowerCase().trim();
  
  // Exact match = highest confidence
  if (variations.includes(normalized)) return 95;
  
  // Contains match = medium confidence
  for (const variation of variations) {
    if (normalized.includes(variation) || variation.includes(normalized)) {
      return 70;
    }
  }
  
  return 50;
}

/**
 * Applies field mapping to transform incoming data to ERP structure
 */
function applyFieldMapping(incomingData, fieldMapping) {
  if (!Array.isArray(incomingData)) {
    throw new Error('Incoming data must be an array');
  }
  
  return incomingData.map((row, index) => {
    const transformedRow = { _rowNumber: index + 1 };
    
    // Apply field mapping
    Object.entries(fieldMapping).forEach(([incomingField, targetField]) => {
      if (targetField && row.hasOwnProperty(incomingField)) {
        transformedRow[targetField] = row[incomingField];
      }
    });
    
    return transformedRow;
  });
}

/**
 * Validates that required fields are mapped
 */
function validateFieldMapping(fieldMapping, requiredFields = []) {
  const mappedFields = Object.values(fieldMapping).filter((field) => field !== null && field !== '');
  const missingRequired = requiredFields.filter((required) => !mappedFields.includes(required));
  
  return {
    isValid: missingRequired.length === 0,
    missingFields: missingRequired,
    mappedCount: mappedFields.length,
  };
}

/**
 * Gets available target fields for a specific entity type
 */
function getAvailableTargetFields(entityType = 'PRODUCT') {
  // For now, return product fields. This can be extended for other entities.
  if (entityType === 'PRODUCT') {
    return [
      { field: 'name', label: 'Product Name', required: true, type: 'string' },
      { field: 'sku', label: 'SKU/Item Code', required: true, type: 'string' },
      { field: 'category', label: 'Category', required: false, type: 'string' },
      { field: 'description', label: 'Description', required: false, type: 'string' },
      { field: 'brand', label: 'Brand', required: false, type: 'string' },
      { field: 'unitOfMeasurement', label: 'Unit of Measurement', required: false, type: 'string' },
      { field: 'purchasePrice', label: 'Purchase Price', required: true, type: 'number' },
      { field: 'sellingPrice', label: 'Selling Price', required: true, type: 'number' },
      { field: 'quantity', label: 'Quantity', required: true, type: 'number' },
      { field: 'minimumStockLevel', label: 'Minimum Stock Level', required: false, type: 'number' },
      { field: 'supplier', label: 'Supplier', required: false, type: 'string' },
      { field: 'warehouse', label: 'Warehouse/Location', required: false, type: 'string' },
    ];
  }
  
  return [];
}

module.exports = {
  suggestFieldMapping,
  applyFieldMapping,
  validateFieldMapping,
  getAvailableTargetFields,
  calculateConfidence,
};
