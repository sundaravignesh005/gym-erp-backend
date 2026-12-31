const Product = require('../../modules/inventory/product.model');

/**
 * Detects duplicate products based on SKU
 */
async function detectDuplicateProducts(products) {
  const duplicates = [];
  const uniqueProducts = [];
  const skuMap = new Map();
  
  // Check for duplicates within the import data itself
  for (let i = 0; i < products.length; i++) {
    const product = products[i];
    const sku = product.sku ? product.sku.trim().toUpperCase() : null;
    const rowNumber = product._rowNumber || i + 1;
    
    if (!sku) continue;
    
    if (skuMap.has(sku)) {
      duplicates.push({
        rowNumber,
        field: 'sku',
        value: sku,
        duplicateRowNumber: skuMap.get(sku),
        reason: 'Duplicate SKU within import file',
      });
    } else {
      skuMap.set(sku, rowNumber);
      uniqueProducts.push(product);
    }
  }
  
  // Check for duplicates against existing database records
  const skus = uniqueProducts.map((p) => p.sku?.trim().toUpperCase()).filter(Boolean);
  
  if (skus.length > 0) {
    const existingProducts = await Product.find({ sku: { $in: skus } }).select('sku _id name');
    
    existingProducts.forEach((existing) => {
      const duplicateIndex = uniqueProducts.findIndex(
        (p) => p.sku?.trim().toUpperCase() === existing.sku
      );
      
      if (duplicateIndex !== -1) {
        const product = uniqueProducts[duplicateIndex];
        const rowNumber = product._rowNumber || duplicateIndex + 1;
        
        duplicates.push({
          rowNumber,
          field: 'sku',
          value: existing.sku,
          existingId: existing._id,
          existingName: existing.name,
          reason: 'SKU already exists in database',
        });
        
        // Remove from unique products
        uniqueProducts.splice(duplicateIndex, 1);
      }
    });
  }
  
  return {
    duplicates,
    uniqueProducts,
    duplicateCount: duplicates.length,
    uniqueCount: uniqueProducts.length,
  };
}

/**
 * Checks if a single SKU already exists
 */
async function checkSKUExists(sku) {
  if (!sku) return false;
  const normalizedSKU = sku.trim().toUpperCase();
  const existing = await Product.findOne({ sku: normalizedSKU });
  return existing !== null;
}

/**
 * Finds potential duplicates based on name similarity (for warnings)
 */
async function findSimilarProducts(productName, threshold = 0.8) {
  if (!productName) return [];
  
  // Use MongoDB text search to find similar names
  const similar = await Product.find(
    { $text: { $search: productName } },
    { score: { $meta: 'textScore' } }
  )
    .sort({ score: { $meta: 'textScore' } })
    .limit(5)
    .select('name sku');
  
  return similar;
}

/**
 * Handles duplicate resolution strategies
 */
function resolveDuplicates(importData, duplicates, strategy = 'SKIP') {
  const resolved = [];
  const skipped = [];
  
  importData.forEach((item) => {
    const rowNumber = item._rowNumber || 0;
    const isDuplicate = duplicates.some((dup) => dup.rowNumber === rowNumber);
    
    if (isDuplicate) {
      if (strategy === 'SKIP') {
        skipped.push(item);
      } else if (strategy === 'UPDATE') {
        // Mark for update (implementation would update existing record)
        resolved.push({ ...item, _action: 'UPDATE' });
      } else if (strategy === 'CREATE_NEW') {
        // Create with modified SKU
        const newSKU = `${item.sku}-DUP-${Date.now()}`;
        resolved.push({ ...item, sku: newSKU, _action: 'CREATE' });
      }
    } else {
      resolved.push({ ...item, _action: 'CREATE' });
    }
  });
  
  return {
    resolved,
    skipped,
    resolvedCount: resolved.length,
    skippedCount: skipped.length,
  };
}

module.exports = {
  detectDuplicateProducts,
  checkSKUExists,
  findSimilarProducts,
  resolveDuplicates,
};
