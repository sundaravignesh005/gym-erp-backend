function normalizeIndianMobileNumber(mobile) {
  if (typeof mobile !== 'string') return null;

  const compactNumber = mobile.trim().replace(/[\s()-]/g, '');
  const match = compactNumber.match(/^(?:\+91|91)?([6-9]\d{9})$/);

  return match ? `+91${match[1]}` : null;
}

function isValidIndianMobileNumber(mobile) {
  return normalizeIndianMobileNumber(mobile) !== null;
}

module.exports = {
  normalizeIndianMobileNumber,
  isValidIndianMobileNumber,
};
