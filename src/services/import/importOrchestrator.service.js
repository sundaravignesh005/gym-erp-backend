const fileParserService = require('./fileParser.service');
const fieldMapperService = require('./fieldMapper.service');
const dataValidatorService = require('./dataValidator.service');
const duplicateDetectorService = require('./duplicateDetector.service');
const ImportHistory = require('../../modules/inventory/importHistory.model');

/**
 * Orchestrates the complete import workflow
 */
class ImportOrchestrator {
  constructor() {
    this.startTime = null;
  }

  /**
   * Step 1: Parse uploaded file
   */
  async parseFile(filePath, fileType) {
    const result = await fileParserService.parseFile(filePath, fileType);
    const fields = fileParserService.detectFields(result.data);
    
    return {
      ...result,
      fields,
    };
  }

  /**
   * Step 2: Suggest field mappings
   */
  suggestMapping(fields, entityType = 'PRODUCT') {
    const fieldNames = fields.map((f) => f.originalName);
    return fieldMapperService.suggestFieldMapping(fieldNames, entityType);
  }

  /**
   * Step 3: Apply field mapping and transform data
   */
  applyMapping(rawData, fieldMapping) {
    return fieldMapperService.applyFieldMapping(rawData, fieldMapping);
  }

  /**
   * Step 4: Validate transformed data
   */
  validateData(transformedData, entityType = 'PRODUCT') {
    if (entityType === 'PRODUCT') {
      return dataValidatorService.validateProducts(transformedData);
    }
    throw new Error(`Validation not implemented for entity type: ${entityType}`);
  }

  /**
   * Step 5: Detect duplicates
   */
  async detectDuplicates(validData, entityType = 'PRODUCT') {
    if (entityType === 'PRODUCT') {
      return await duplicateDetectorService.detectDuplicateProducts(validData);
    }
    throw new Error(`Duplicate detection not implemented for entity type: ${entityType}`);
  }

  /**
   * Step 6: Sanitize data before import
   */
  sanitizeData(data, entityType = 'PRODUCT') {
    if (entityType === 'PRODUCT') {
      return data.map((item) => dataValidatorService.sanitizeProduct(item));
    }
    throw new Error(`Sanitization not implemented for entity type: ${entityType}`);
  }

  /**
   * Create import history record
   */
  async createImportHistory(params) {
    const {
      sourceType,
      sourceDescription,
      fileName,
      module,
      entityType,
      totalRecords,
      fieldMapping,
    } = params;

    const importHistory = new ImportHistory({
      sourceType,
      sourceDescription,
      fileName,
      module,
      entityType,
      totalRecords,
      fieldMapping: new Map(Object.entries(fieldMapping || {})),
      status: 'PENDING',
    });

    await importHistory.save();
    return importHistory;
  }

  /**
   * Update import history with results
   */
  async updateImportHistory(importHistoryId, updateData) {
    const importHistory = await ImportHistory.findById(importHistoryId);
    if (!importHistory) {
      throw new Error('Import history not found');
    }

    Object.assign(importHistory, updateData);
    
    if (this.startTime) {
      importHistory.importDuration = Date.now() - this.startTime;
    }

    await importHistory.save();
    return importHistory;
  }

  /**
   * Complete import workflow preview (without saving to database)
   */
  async previewImport(filePath, fileType, fieldMapping, entityType = 'PRODUCT') {
    // Parse file
    const parseResult = await this.parseFile(filePath, fileType);
    
    // Apply mapping
    const transformedData = this.applyMapping(parseResult.data, fieldMapping);
    
    // Validate
    const validationResult = this.validateData(transformedData, entityType);
    
    // Detect duplicates
    const duplicateResult = await this.detectDuplicates(
      validationResult.validRecords,
      entityType
    );
    
    // Sanitize
    const sanitizedData = this.sanitizeData(duplicateResult.uniqueProducts, entityType);
    
    return {
      totalRecords: parseResult.totalRows,
      validRecords: validationResult.validCount,
      invalidRecords: validationResult.invalidCount,
      duplicates: duplicateResult.duplicateCount,
      readyToImport: sanitizedData.length,
      errors: validationResult.errors,
      warnings: validationResult.warnings,
      duplicateDetails: duplicateResult.duplicates,
      previewData: sanitizedData.slice(0, 10), // First 10 records for preview
    };
  }

  /**
   * Get available target fields for mapping
   */
  getTargetFields(entityType = 'PRODUCT') {
    return fieldMapperService.getAvailableTargetFields(entityType);
  }

  /**
   * Validate field mapping completeness
   */
  validateMapping(fieldMapping, entityType = 'PRODUCT') {
    const targetFields = this.getTargetFields(entityType);
    const requiredFields = targetFields.filter((f) => f.required).map((f) => f.field);
    return fieldMapperService.validateFieldMapping(fieldMapping, requiredFields);
  }
}

module.exports = new ImportOrchestrator();
