const { getDatabaseState } = require('../../config/database');

function getHealth() {
  return {
    status: 'ok',
    service: 'smarterp-backend',
    uptimeSeconds: Math.round(process.uptime()),
    database: getDatabaseState(),
    timestamp: new Date().toISOString(),
  };
}

module.exports = { getHealth };
