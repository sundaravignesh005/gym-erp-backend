const SalaryRecord = require('./salary.model');
const Trainer = require('./trainer.model');
const Staff = require('./staff.model');
const Attendance = require('./attendance.model');
const LeaveRequest = require('./leaveRequest.model');
const GymSettings = require('./gymSettings.model');
const ApiError = require('../../utils/ApiError');
const { generatePayslipPdfBuffer } = require('./pdf.service');

async function listSalaries(filters = {}) {
  const query = {};
  if (filters.employeeType) query.employeeType = filters.employeeType;
  if (filters.trainer) query.trainer = filters.trainer;
  if (filters.staff) query.staff = filters.staff;
  if (filters.month) query.month = parseInt(filters.month, 10);
  if (filters.year) query.year = parseInt(filters.year, 10);
  if (filters.status) query.status = filters.status;

  return SalaryRecord.find(query)
    .populate('trainer', 'trainerCode firstName lastName email')
    .populate('staff', 'employeeCode firstName lastName designation department email')
    .sort({ year: -1, month: -1, createdAt: -1 })
    .lean();
}

async function getSalaryById(id) {
  const salary = await SalaryRecord.findById(id)
    .populate('trainer', 'trainerCode firstName lastName email')
    .populate('staff', 'employeeCode firstName lastName designation department email')
    .lean();
  if (!salary) throw new ApiError(404, 'Salary record not found');
  return salary;
}

async function createSalaryRecord(data, actorUser) {
  const payload = { ...data, processedBy: actorUser?._id };

  if (payload.employeeType === 'TRAINER') {
    const trainer = await Trainer.findById(payload.trainer);
    if (!trainer) throw new ApiError(404, 'Trainer not found');
    payload.employeeCode = trainer.trainerCode;
    payload.employeeName = `${trainer.firstName} ${trainer.lastName}`;
    payload.designation = payload.designation || 'Fitness Trainer';
    if (payload.basicSalary === undefined) {
      payload.basicSalary = trainer.basicSalary || trainer.salary || 0;
    }
    if (payload.allowances === undefined) {
      payload.allowances = trainer.allowances || 0;
    }
  } else if (payload.employeeType === 'STAFF') {
    const staff = await Staff.findById(payload.staff);
    if (!staff) throw new ApiError(404, 'Staff member not found');
    payload.employeeCode = staff.employeeCode;
    payload.employeeName = `${staff.firstName} ${staff.lastName}`;
    payload.designation = staff.designation || 'Staff';
    if (payload.basicSalary === undefined) {
      payload.basicSalary = staff.basicSalary || 0;
    }
    if (payload.allowances === undefined) {
      payload.allowances = staff.allowances || 0;
    }
  } else {
    throw new ApiError(400, 'employeeType must be TRAINER or STAFF');
  }

  const salary = await SalaryRecord.create(payload);
  return getSalaryById(salary._id);
}

async function processMonthlySalaries({ month, year, workingDays = 26 }, actorUser) {
  const targetMonth = parseInt(month, 10) || new Date().getMonth() + 1;
  const targetYear = parseInt(year, 10) || new Date().getFullYear();
  const start = new Date(targetYear, targetMonth - 1, 1);
  const end = new Date(targetYear, targetMonth, 0, 23, 59, 59, 999);

  const [trainers, staffList] = await Promise.all([
    Trainer.find({ status: { $ne: 'INACTIVE' } }).lean(),
    Staff.find({ employmentStatus: { $ne: 'INACTIVE' } }).lean(),
  ]);

  const created = [];

  for (const t of trainers) {
    const exists = await SalaryRecord.findOne({ employeeType: 'TRAINER', trainer: t._id, month: targetMonth, year: targetYear });
    if (exists) continue;

    const [presentDays, approvedLeaves] = await Promise.all([
      Attendance.countDocuments({ entityType: 'TRAINER', trainer: t._id, date: { $gte: start, $lte: end } }),
      LeaveRequest.find({ employeeType: 'TRAINER', trainer: t._id, status: 'APPROVED', startDate: { $lte: end }, endDate: { $gte: start } }).lean(),
    ]);
    const leaveDays = approvedLeaves.reduce((s, l) => s + (l.days || 1), 0);
    const basicSalary = t.basicSalary || t.salary || 0;
    const allowances = t.allowances || 0;

    const rec = await SalaryRecord.create({
      employeeType: 'TRAINER',
      trainer: t._id,
      employeeCode: t.trainerCode,
      employeeName: `${t.firstName} ${t.lastName}`,
      designation: 'Fitness Trainer',
      month: targetMonth,
      year: targetYear,
      basicSalary,
      allowances,
      bonus: 0,
      deductions: 0,
      attendanceAdjustments: 0,
      workingDays,
      presentDays: presentDays || workingDays,
      leaveDays,
      status: 'PROCESSED',
      processedBy: actorUser?._id,
    });
    created.push(rec);
  }

  for (const s of staffList) {
    const exists = await SalaryRecord.findOne({ employeeType: 'STAFF', staff: s._id, month: targetMonth, year: targetYear });
    if (exists) continue;

    const [presentDays, approvedLeaves] = await Promise.all([
      Attendance.countDocuments({ entityType: 'STAFF', staff: s._id, date: { $gte: start, $lte: end } }),
      LeaveRequest.find({ employeeType: 'STAFF', staff: s._id, status: 'APPROVED', startDate: { $lte: end }, endDate: { $gte: start } }).lean(),
    ]);
    const leaveDays = approvedLeaves.reduce((sum, l) => sum + (l.days || 1), 0);
    const unpaidLeaves = approvedLeaves.filter((l) => l.leaveType === 'UNPAID').reduce((sum, l) => sum + (l.days || 1), 0);
    const perDay = (s.basicSalary || 0) / workingDays;
    const attendanceAdjustments = unpaidLeaves > 0 ? -Math.round(perDay * unpaidLeaves) : 0;

    const rec = await SalaryRecord.create({
      employeeType: 'STAFF',
      staff: s._id,
      employeeCode: s.employeeCode,
      employeeName: `${s.firstName} ${s.lastName}`,
      designation: s.designation || 'Staff',
      month: targetMonth,
      year: targetYear,
      basicSalary: s.basicSalary || 0,
      allowances: s.allowances || 0,
      bonus: 0,
      deductions: 0,
      attendanceAdjustments,
      workingDays,
      presentDays: presentDays || workingDays,
      leaveDays,
      status: 'PROCESSED',
      processedBy: actorUser?._id,
    });
    created.push(rec);
  }

  return {
    month: targetMonth,
    year: targetYear,
    processedCount: created.length,
    records: created,
  };
}

async function markSalaryPaid(id, { paymentMethod, transactionRef, paymentDate, bonus, deductions, attendanceAdjustments, notes }) {
  const salary = await SalaryRecord.findById(id);
  if (!salary) throw new ApiError(404, 'Salary record not found');

  if (bonus !== undefined) salary.bonus = Number(bonus);
  if (deductions !== undefined) salary.deductions = Number(deductions);
  if (attendanceAdjustments !== undefined) salary.attendanceAdjustments = Number(attendanceAdjustments);
  if (notes !== undefined) salary.notes = notes;

  salary.status = 'PAID';
  salary.paymentMethod = paymentMethod || salary.paymentMethod || 'BANK_TRANSFER';
  salary.transactionRef = transactionRef || salary.transactionRef;
  salary.paymentDate = paymentDate ? new Date(paymentDate) : new Date();

  await salary.save();
  return getSalaryById(salary._id);
}

async function generatePayslipPdf(id) {
  const salary = await getSalaryById(id);
  const settings = (await GymSettings.findOne({ key: 'DEFAULT' }).lean()) || {};
  const pdfBuffer = await generatePayslipPdfBuffer(salary, settings);
  return { salary, pdfBuffer };
}

module.exports = {
  listSalaries,
  getSalaryById,
  createSalaryRecord,
  processMonthlySalaries,
  markSalaryPaid,
  generatePayslipPdf,
};
