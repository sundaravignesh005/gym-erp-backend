const PDFDocument = require('pdfkit');

function formatCurrency(amount) {
  const num = Number(amount || 0);
  return `INR ${num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function formatDate(d) {
  if (!d) return 'N/A';
  return new Date(d).toLocaleDateString('en-IN', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
  });
}

function generateInvoicePdfBuffer(invoice, settings = {}) {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ margin: 50, size: 'A4' });
      const chunks = [];
      doc.on('data', (chunk) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      const gymName = settings.gymName || 'SmartERP Fitness & Gym';
      const gymAddress = settings.address || '100 Fitness Avenue, Commercial Hub, Bengaluru';
      const gymPhone = settings.phone || '+91 98765 43210';
      const gymEmail = settings.email || 'billing@smarterp-gym.com';
      const gstNumber = settings.gstNumber || '';

      // Header Banner
      doc.rect(0, 0, doc.page.width, 105).fill('#0b1530');
      doc.fillColor('#ffffff').fontSize(22).font('Helvetica-Bold').text(gymName, 50, 30);
      doc.fontSize(9.5).font('Helvetica').fillColor('#cbd5e1')
        .text(gymAddress, 50, 58)
        .text(`Phone: ${gymPhone}  |  Email: ${gymEmail}${gstNumber ? `  |  GSTIN: ${gstNumber}` : ''}`, 50, 73);

      doc.fillColor('#ffffff').fontSize(18).font('Helvetica-Bold')
        .text('TAX INVOICE', 400, 32, { align: 'right', width: 145 });
      doc.fontSize(10).font('Helvetica').fillColor('#93c5fd')
        .text(invoice.invoiceNumber || 'INV', 400, 56, { align: 'right', width: 145 })
        .text(`Status: ${invoice.status}`, 400, 72, { align: 'right', width: 145 });

      doc.fillColor('#111827');
      let y = 128;

      // Bill To & Invoice Metadata
      const member = invoice.member || {};
      const memberName = member.fullName || `${member.firstName || ''} ${member.lastName || ''}`.trim() || 'N/A';

      doc.fontSize(10).font('Helvetica-Bold').fillColor('#4b5563').text('BILL TO', 50, y);
      doc.fontSize(10).font('Helvetica-Bold').fillColor('#4b5563').text('INVOICE DETAILS', 330, y);

      y += 16;
      doc.fontSize(11).font('Helvetica-Bold').fillColor('#111827').text(memberName, 50, y);
      doc.fontSize(9.5).font('Helvetica').fillColor('#374151')
        .text(`Member ID: ${member.memberCode || 'N/A'}`, 50, y + 16)
        .text(`Email: ${member.email || 'N/A'}`, 50, y + 30)
        .text(`Phone: ${member.phone || 'N/A'}`, 50, y + 44);

      doc.fontSize(9.5).font('Helvetica').fillColor('#374151')
        .text(`Invoice Date: ${formatDate(invoice.invoiceDate)}`, 330, y)
        .text(`Due Date: ${formatDate(invoice.dueDate)}`, 330, y + 15)
        .text(`Payment Method: ${invoice.paymentMode || 'N/A'}`, 330, y + 30)
        .text(`Plan: ${invoice.planName || invoice.membership?.plan?.planName || 'Membership'}`, 330, y + 45);

      if (invoice.startDate || invoice.expiryDate) {
        doc.text(
          `Period: ${formatDate(invoice.startDate)} to ${formatDate(invoice.expiryDate)} (${invoice.membershipDuration || ''})`,
          330,
          y + 60,
          { width: 220 }
        );
      }

      y += 95;

      // Line Items Table Header
      doc.rect(50, y, 495, 24).fill('#f3f4f6');
      doc.fillColor('#111827').font('Helvetica-Bold').fontSize(9.5)
        .text('#', 58, y + 7)
        .text('Description', 85, y + 7)
        .text('Qty', 340, y + 7, { width: 40, align: 'right' })
        .text('Unit Price', 385, y + 7, { width: 75, align: 'right' })
        .text('Amount', 465, y + 7, { width: 72, align: 'right' });

      y += 28;
      const items = invoice.items && invoice.items.length > 0
        ? invoice.items
        : [
            {
              description: invoice.planName || 'Gym Membership',
              quantity: 1,
              unitPrice: invoice.membershipAmount || invoice.totalAmount || 0,
              amount: invoice.membershipAmount || invoice.totalAmount || 0,
            },
          ];

      items.forEach((item, idx) => {
        doc.font('Helvetica').fontSize(9.5).fillColor('#1f2937')
          .text(String(idx + 1), 58, y)
          .text(item.description || 'Item', 85, y, { width: 250 })
          .text(String(item.quantity || 1), 340, y, { width: 40, align: 'right' })
          .text(formatCurrency(item.unitPrice), 385, y, { width: 75, align: 'right' })
          .text(formatCurrency(item.amount), 465, y, { width: 72, align: 'right' });
        y += 22;
        doc.moveTo(50, y - 4).lineTo(545, y - 4).strokeColor('#e5e7eb').lineWidth(0.5).stroke();
      });

      y += 14;

      // Summary Box
      const summaryX = 330;
      const drawSummaryRow = (label, value, bold = false, color = '#111827') => {
        doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(bold ? 10.5 : 9.5).fillColor(color);
        doc.text(label, summaryX, y, { width: 120 });
        doc.text(value, summaryX + 120, y, { width: 95, align: 'right' });
        y += bold ? 20 : 16;
      };

      drawSummaryRow('Subtotal:', formatCurrency(invoice.subtotal));
      if ((invoice.discount || 0) > 0) {
        drawSummaryRow('Discount:', `- ${formatCurrency(invoice.discount)}`, false, '#059669');
      }
      drawSummaryRow(`Tax (${invoice.taxRate || 0}%):`, formatCurrency(invoice.taxAmount));
      doc.moveTo(summaryX, y - 2).lineTo(545, y - 2).strokeColor('#9ca3af').lineWidth(0.8).stroke();
      y += 4;
      drawSummaryRow('Total Amount:', formatCurrency(invoice.totalAmount), true, '#0b1530');
      drawSummaryRow('Amount Paid:', formatCurrency(invoice.paidAmount || 0), true, '#059669');
      const pending = invoice.pendingAmount !== undefined
        ? invoice.pendingAmount
        : Math.max(0, (invoice.totalAmount || 0) - (invoice.paidAmount || 0));
      drawSummaryRow('Pending Balance:', formatCurrency(pending), true, pending > 0 ? '#dc2626' : '#059669');

      if (invoice.notes) {
        y += 18;
        doc.font('Helvetica-Bold').fontSize(9.5).fillColor('#374151').text('Notes:', 50, y);
        doc.font('Helvetica').fontSize(9).fillColor('#4b5563').text(invoice.notes, 50, y + 14, { width: 495 });
      }

      // Footer
      doc.fontSize(8.5).fillColor('#6b7280')
        .text(
          'This is a computer-generated invoice from SmartERP Gym Management System.',
          50,
          doc.page.height - 60,
          { align: 'center', width: 495 }
        );

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}

function generatePayslipPdfBuffer(salary, settings = {}) {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ margin: 50, size: 'A4' });
      const chunks = [];
      doc.on('data', (chunk) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      const gymName = settings.gymName || 'SmartERP Fitness & Gym';
      const gymAddress = settings.address || '100 Fitness Avenue, Commercial Hub, Bengaluru';
      const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      const periodLabel = `${monthNames[(salary.month || 1) - 1] || salary.month} ${salary.year}`;

      doc.rect(0, 0, doc.page.width, 95).fill('#0b1530');
      doc.fillColor('#ffffff').fontSize(20).font('Helvetica-Bold').text(gymName, 50, 26);
      doc.fontSize(9.5).font('Helvetica').fillColor('#cbd5e1').text(gymAddress, 50, 52);
      doc.fillColor('#ffffff').fontSize(16).font('Helvetica-Bold')
        .text('SALARY PAYSLIP', 370, 28, { align: 'right', width: 175 });
      doc.fontSize(10).font('Helvetica').fillColor('#93c5fd')
        .text(salary.payslipNumber || 'PAYSLIP', 370, 50, { align: 'right', width: 175 })
        .text(`Period: ${periodLabel}`, 370, 65, { align: 'right', width: 175 });

      let y = 120;
      doc.fillColor('#111827').font('Helvetica-Bold').fontSize(11).text('Employee Details', 50, y);
      y += 18;
      doc.font('Helvetica').fontSize(10).fillColor('#374151')
        .text(`Employee Name: ${salary.employeeName}`, 50, y)
        .text(`Employee ID: ${salary.employeeCode || 'N/A'}`, 320, y)
        .text(`Role / Type: ${salary.employeeType}`, 50, y + 16)
        .text(`Designation: ${salary.designation || 'N/A'}`, 320, y + 16)
        .text(`Working / Present Days: ${salary.presentDays || 0} / ${salary.workingDays || 26}`, 50, y + 32)
        .text(`Leave Days: ${salary.leaveDays || 0}`, 320, y + 32)
        .text(`Payment Status: ${salary.status}`, 50, y + 48)
        .text(`Payment Method: ${salary.paymentMethod || 'BANK_TRANSFER'}`, 320, y + 48);

      y += 85;
      doc.rect(50, y, 495, 24).fill('#f3f4f6');
      doc.fillColor('#111827').font('Helvetica-Bold').fontSize(10)
        .text('Earnings & Deductions', 60, y + 7)
        .text('Amount', 440, y + 7, { width: 95, align: 'right' });

      y += 30;
      const rows = [
        ['Basic Salary', formatCurrency(salary.basicSalary), '#111827'],
        ['Allowances', formatCurrency(salary.allowances), '#111827'],
        ['Bonus', formatCurrency(salary.bonus), '#059669'],
        ['Attendance Adjustments', formatCurrency(salary.attendanceAdjustments), (salary.attendanceAdjustments || 0) < 0 ? '#dc2626' : '#111827'],
        ['Deductions', `- ${formatCurrency(salary.deductions)}`, '#dc2626'],
      ];

      rows.forEach(([label, val, color]) => {
        doc.font('Helvetica').fontSize(10).fillColor('#374151').text(label, 60, y);
        doc.fillColor(color).text(val, 440, y, { width: 95, align: 'right' });
        y += 22;
        doc.moveTo(50, y - 4).lineTo(545, y - 4).strokeColor('#e5e7eb').lineWidth(0.5).stroke();
      });

      y += 10;
      doc.rect(50, y, 495, 34).fill('#eff6ff');
      doc.font('Helvetica-Bold').fontSize(12).fillColor('#1d4ed8')
        .text('NET SALARY PAYABLE', 60, y + 10)
        .text(formatCurrency(salary.netSalary), 420, y + 10, { width: 115, align: 'right' });

      if (salary.paymentDate) {
        y += 52;
        doc.font('Helvetica').fontSize(9.5).fillColor('#4b5563')
          .text(`Paid On: ${formatDate(salary.paymentDate)}${salary.transactionRef ? `  |  Ref: ${salary.transactionRef}` : ''}`, 50, y);
      }

      doc.fontSize(8.5).fillColor('#6b7280')
        .text(
          'Generated by SmartERP Payroll Module. Confidential Employee Document.',
          50,
          doc.page.height - 60,
          { align: 'center', width: 495 }
        );

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}

module.exports = {
  generateInvoicePdfBuffer,
  generatePayslipPdfBuffer,
};
