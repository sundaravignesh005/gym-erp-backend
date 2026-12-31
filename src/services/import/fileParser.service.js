const XLSX = require('xlsx');
const csv = require('csv-parser');
const fs = require('fs');
const { Readable } = require('stream');

/**
 * Parses Excel files (.xlsx, .xls) and returns data as array of objects
 */
async function parseExcel(filePath) {
  try {
    const workbook = XLSX.readFile(filePath);
    const sheetName = workbook.SheetNames[0]; // Use first sheet
    const worksheet = workbook.Sheets[sheetName];
    
    // Convert to JSON with header row as keys
    const data = XLSX.utils.sheet_to_json(worksheet, {
      raw: false, // Keep values as strings for consistent processing
      defval: '', // Default value for empty cells
    });
    
    return {
      success: true,
      data,
      sheetName,
      totalRows: data.length,
    };
  } catch (error) {
    throw new Error(`Excel parsing failed: ${error.message}`);
  }
}

/**
 * Parses CSV files and returns data as array of objects
 */
async function parseCSV(filePath) {
  return new Promise((resolve, reject) => {
    const results = [];
    
    fs.createReadStream(filePath)
      .pipe(csv())
      .on('data', (row) => results.push(row))
      .on('end', () => {
        resolve({
          success: true,
          data: results,
          totalRows: results.length,
        });
      })
      .on('error', (error) => {
        reject(new Error(`CSV parsing failed: ${error.message}`));
      });
  });
}

/**
 * Parses CSV from buffer (useful for uploaded files)
 */
async function parseCSVFromBuffer(buffer) {
  return new Promise((resolve, reject) => {
    const results = [];
    const stream = Readable.from(buffer.toString());
    
    stream
      .pipe(csv())
      .on('data', (row) => results.push(row))
      .on('end', () => {
        resolve({
          success: true,
          data: results,
          totalRows: results.length,
        });
      })
      .on('error', (error) => {
        reject(new Error(`CSV parsing failed: ${error.message}`));
      });
  });
}

/**
 * Detects and extracts field names from parsed data
 */
function detectFields(data) {
  if (!data || data.length === 0) {
    return [];
  }
  
  // Get field names from first row
  const fields = Object.keys(data[0]);
  
  // Analyze field data types and sample values
  return fields.map((field) => {
    const sampleValues = data
      .slice(0, 5)
      .map((row) => row[field])
      .filter((val) => val !== null && val !== undefined && val !== '');
    
    return {
      originalName: field,
      sampleValues,
      dataType: inferDataType(sampleValues),
      hasData: sampleValues.length > 0,
    };
  });
}

/**
 * Infers data type from sample values
 */
function inferDataType(values) {
  if (values.length === 0) return 'string';
  
  const numericCount = values.filter((v) => !isNaN(parseFloat(v)) && isFinite(v)).length;
  const dateCount = values.filter((v) => !isNaN(Date.parse(v))).length;
  
  if (numericCount === values.length) return 'number';
  if (dateCount === values.length) return 'date';
  return 'string';
}

/**
 * Main parse function that handles different file types
 */
async function parseFile(filePath, fileType) {
  const extension = fileType.toLowerCase();
  
  if (extension === 'xlsx' || extension === 'xls') {
    return await parseExcel(filePath);
  } else if (extension === 'csv') {
    return await parseCSV(filePath);
  } else {
    throw new Error(`Unsupported file type: ${fileType}`);
  }
}

module.exports = {
  parseExcel,
  parseCSV,
  parseCSVFromBuffer,
  parseFile,
  detectFields,
  inferDataType,
};
