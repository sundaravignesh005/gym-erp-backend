const asyncHandler = require('../../utils/asyncHandler');
const { success } = require('../../utils/apiResponse');
const salaryService = require('./salary.service');
const ApiError = require('../../utils/ApiError');
const { recordAudit } = require('../../middleware/auth.middleware');

function assertSalaryOwnership(req, salary) {
  if (req.user.role === 'TRAINER') {
    const trainerId = salary.trainer?._id || salary.trainer;
    if (salary.employeeType !== 'TRAINER' || String(trainerId) !== String(req.user.linkedTrainer)) {
      throw new ApiError(403, 'Access denied to other employees\' salary information');
    }
  } else if (req.user.role === 'STAFF') {
    const staffId = salary.staff?._id || salary.staff;
    if (salary.employeeType !== 'STAFF' || String(staffId) !== String(req.user.linkedStaff)) {
      throw new ApiError(403, 'Access denied to other employees\' salary information');
    }
  }
}

exports.listSalaries = asyncHandler(async (req, res) => {
  const filters = { ...req.query };
  if (req.user.role === 'TRAINER') {
    if (!req.user.linkedTrainer) throw new ApiError(403, 'Trainer profile not linked');
    filters.employeeType = 'TRAINER';
    filters.trainer = req.user.linkedTrainer;
    delete filters.staff;
  } else if (req.user.role === 'STAFF') {
    if (!req.user.linkedStaff) throw new ApiError(403, 'Staff profile not linked');
    filters.employeeType = 'STAFF';
    filters.staff = req.user.linkedStaff;
    delete filters.trainer;
  }

  const salaries = await salaryService.listSalaries(filters);
  success(res, { data: salaries, message: 'Salary records retrieved successfully' });
});

exports.getSalaryById = asyncHandler(async (req, res) => {
  const salary = await salaryService.getSalaryById(req.params.id);
  assertSalaryOwnership(req, salary);
  success(res, { data: salary, message: 'Salary record retrieved successfully' });
});

exports.createSalary = asyncHandler(async (req, res) => {
  const salary = await salaryService.createSalaryRecord(req.body, req.user);
  await recordAudit(req, {
    action: 'CREATE_SALARY',
    resourceType: 'SalaryRecord',
    resourceId: salary._id,
    details: { payslipNumber: salary.payslipNumber, netSalary: salary.netSalary },
  });
  success(res, { data: salary, message: 'Salary record created successfully', statusCode: 201 });
});

exports.processMonthly = asyncHandler(async (req, res) => {
  const result = await salaryService.processMonthlySalaries(req.body, req.user);
  await recordAudit(req, {
    action: 'PROCESS_MONTHLY_SALARY',
    resourceType: 'SalaryRecord',
    details: { month: result.month, year: result.year, count: result.processedCount },
  });
  success(res, { data: result, message: `Processed ${result.processedCount} salary record(s)` });
});

exports.markPaid = asyncHandler(async (req, res) => {
  const salary = await salaryService.markSalaryPaid(req.params.id, req.body);
  await recordAudit(req, {
    action: 'PAY_SALARY',
    resourceType: 'SalaryRecord',
    resourceId: salary._id,
    details: { payslipNumber: salary.payslipNumber, netSalary: salary.netSalary },
  });
  success(res, { data: salary, message: 'Salary payment recorded successfully' });
});

exports.downloadPayslipPdf = asyncHandler(async (req, res) => {
  const { salary, pdfBuffer } = await salaryService.generatePayslipPdf(req.params.id);
  assertSalaryOwnership(req, salary);
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${salary.payslipNumber}.pdf"`);
  res.send(pdfBuffer);
});
