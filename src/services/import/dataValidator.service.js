/**
 * Data validation service for import data
 */

/**
 * Validates a single product record
 */
function validateProduct(product, rowNumber) {
  const errors = [];
  const warnings = [];
  
  // Required field validation
  if (!product.name || product.name.trim() === '') {
    errors.push({
      rowNumber,
      field: 'name',
      value: product.name,
      error: 'Product name is required',
      severity: 'ERROR',
    });
  }
  
  if (!product.sku || product.sku.trim() === '') {
    errors.push({
      rowNumber,
      field: 'sku',
      value: product.sku,
      error: 'SKU is required',
      severity: 'ERROR',
    });
  }
  
  // Price validation
  if (product.purchasePrice !== undefined && product.purchasePrice !== null) {
    const price = parseFloat(product.purchasePrice);
    if (isNaN(price)) {
      errors.push({
        rowNumber,
        field: 'purchasePrice',
        value: product.purchasePrice,
        error: 'Purchase price must be a valid number',
        severity: 'ERROR',
      });
    } else if (price < 0) {
      errors.push({
        rowNumber,
        field: 'purchasePrice',
        value: product.purchasePrice,
        error: 'Purchase price cannot be negative',
        severity: 'ERROR',
      });
    }
  } else {
    errors.push({
      rowNumber,
      field: 'purchasePrice',
      value: product.purchasePrice,
      error: 'Purchase price is required',
      severity: 'ERROR',
    });
  }
  
  if (product.sellingPrice !== undefined && product.sellingPrice !== null) {
    const price = parseFloat(product.sellingPrice);
    if (isNaN(price)) {
      errors.push({
        rowNumber,
        field: 'sellingPrice',
        value: product.sellingPrice,
        error: 'Selling price must be a valid number',
        severity: 'ERROR',
      });
    } else if (price < 0) {
      errors.push({
        rowNumber,
        field: 'sellingPrice',
        value: product.sellingPrice,
        error: 'Selling price cannot be negative',
        severity: 'ERROR',
      });
    }
  } else {
    errors.push({
      rowNumber,
      field: 'sellingPrice',
      value: product.sellingPrice,
      error: 'Selling price is required',
      severity: 'ERROR',
    });
  }
  
  // Quantity validation
  if (product.quantity !== undefined && product.quantity !== null) {
    const qty = parseFloat(product.quantity);
    if (isNaN(qty)) {
      errors.push({
        rowNumber,
        field: 'quantity',
        value: product.quantity,
        error: 'Quantity must be a valid number',
        severity: 'ERROR',
      });
    } else if (qty < 0) {
      errors.push({
        rowNumber,
        field: 'quantity',
        value: product.quantity,
        error: 'Quantity cannot be negative',
        severity: 'ERROR',
      });
    }
  } else {
    errors.push({
      rowNumber,
      field: 'quantity',
      value: product.quantity,
      error: 'Quantity is required',
      severity: 'ERROR',
    });
  }
  
  // Minimum stock level validation
  if (product.minimumStockLevel !== undefined && product.minimumStockLevel !== null && product.minimumStockLevel !== '') {
    const minStock = parseFloat(product.minimumStockLevel);
    if (isNaN(minStock)) {
      warnings.push({
        rowNumber,
        field: 'minimumStockLevel',
        value: product.minimumStockLevel,
        error: 'Minimum stock level must be a valid number',
        severity: 'WARNING',
      });
    } else if (minStock < 0) {
      warnings.push({
        rowNumber,
        field: 'minimumStockLevel',
        value: product.minimumStockLevel,
        error: 'Minimum stock level cannot be negative',
        severity: 'WARNING',
      });
    }
  }
  
  // Business logic warnings
  if (product.sellingPrice && product.purchasePrice) {
    const selling = parseFloat(product.sellingPrice);
    const purchase = parseFloat(product.purchasePrice);
    if (!isNaN(selling) && !isNaN(purchase) && selling < purchase) {
      warnings.push({
        rowNumber,
        field: 'sellingPrice',
        value: product.sellingPrice,
        error: 'Selling price is less than purchase price (negative margin)',
        severity: 'WARNING',
      });
    }
  }
  
  // Length validation
  if (product.name && product.name.length > 200) {
    errors.push({
      rowNumber,
      field: 'name',
      value: product.name,
      error: 'Product name cannot exceed 200 characters',
      severity: 'ERROR',
    });
  }
  
  if (product.sku && product.sku.length > 50) {
    errors.push({
      rowNumber,
      field: 'sku',
      value: product.sku,
      error: 'SKU cannot exceed 50 characters',
      severity: 'ERROR',
    });
  }
  
  return {
    isValid: errors.length === 0,
    errors,
    warnings,
  };
}

/**
 * Validates an array of products
 */
function validateProducts(products) {
  const allErrors = [];
  const allWarnings = [];
  const validRecords = [];
  const invalidRecords = [];
  
  products.forEach((product) => {
    const rowNumber = product._rowNumber || 0;
    const validation = validateProduct(product, rowNumber);
    
    if (validation.isValid) {
      validRecords.push(product);
    } else {
      invalidRecords.push({
        ...product,
        _validationErrors: validation.errors,
      });
    }
    
    allErrors.push(...validation.errors);
    allWarnings.push(...validation.warnings);
  });
  
  return {
    isValid: allErrors.length === 0,
    validRecords,
    invalidRecords,
    errors: allErrors,
    warnings: allWarnings,
    totalRecords: products.length,
    validCount: validRecords.length,
    invalidCount: invalidRecords.length,
  };
}

/**
 * Sanitizes and transforms product data
 */
function sanitizeProduct(product) {
  const sanitized = {};
  
  // Required fields - Trim strings
  if (product.name !== undefined && product.name !== null) {
    sanitized.name = String(product.name).trim();
  }
  if (product.sku !== undefined && product.sku !== null) {
    sanitized.sku = String(product.sku).trim().toUpperCase();
  }
  
  // Optional string fields
  if (product.category !== undefined && product.category !== null && product.category !== '') {
    sanitized.category = String(product.category).trim();
  }
  if (product.description !== undefined && product.description !== null && product.description !== '') {
    sanitized.description = String(product.description).trim();
  }
  if (product.brand !== undefined && product.brand !== null && product.brand !== '') {
    sanitized.brand = String(product.brand).trim();
  }
  if (product.supplier !== undefined && product.supplier !== null && product.supplier !== '') {
    sanitized.supplier = String(product.supplier).trim();
  }
  if (product.warehouse !== undefined && product.warehouse !== null && product.warehouse !== '') {
    sanitized.warehouse = String(product.warehouse).trim();
  }
  
  // Required number fields
  if (product.purchasePrice !== undefined && product.purchasePrice !== null) {
    sanitized.purchasePrice = parseFloat(product.purchasePrice) || 0;
  }
  if (product.sellingPrice !== undefined && product.sellingPrice !== null) {
    sanitized.sellingPrice = parseFloat(product.sellingPrice) || 0;
  }
  if (product.quantity !== undefined && product.quantity !== null) {
    sanitized.quantity = parseFloat(product.quantity) || 0;
  }
  
  // Optional number fields
  if (product.minimumStockLevel !== undefined && product.minimumStockLevel !== null && product.minimumStockLevel !== '') {
    sanitized.minimumStockLevel = parseFloat(product.minimumStockLevel) || 0;
  } else {
    sanitized.minimumStockLevel = 0;
  }
  
  // Handle unit of measurement
  if (product.unitOfMeasurement !== undefined && product.unitOfMeasurement !== null && product.unitOfMeasurement !== '') {
    const uom = String(product.unitOfMeasurement).trim().toUpperCase();
    const validUOMs = ['PCS', 'KG', 'L', 'M', 'BOX', 'SET', 'UNIT', 'DOZEN', 'CASE', 'OTHER'];
    sanitized.unitOfMeasurement = validUOMs.includes(uom) ? uom : 'PCS';
  } else {
    sanitized.unitOfMeasurement = 'PCS';
  }
  
  // Set defaults
  sanitized.isActive = true;
  
  return sanitized;
}

module.exports = {
  validateProduct,
  validateProducts,
  sanitizeProduct,
};
