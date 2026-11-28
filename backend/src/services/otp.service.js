const axios = require('axios');
const crypto = require('crypto');

function generateOtp() {
  return crypto.randomInt(0, 1000000).toString().padStart(6, '0');
}

async function sendOtpSms(phone, code) {
  const { MSG91_AUTH_KEY, MSG91_SENDER_ID, MSG91_TEMPLATE_ID } = process.env;

  if (!MSG91_AUTH_KEY) {
    if (process.env.NODE_ENV === 'development' && process.env.DEV_LOG_OTP === 'true') {
      console.log(`[DEV MODE] OTP for ${phone}: ${code}`);
      return;
    }
    throw new Error('SMS provider is not configured');
  }

  await axios.post(
    'https://control.msg91.com/api/v5/otp',
    {
      mobile: phone,
      otp: code,
      sender: MSG91_SENDER_ID,
      template_id: MSG91_TEMPLATE_ID,
    },
    { headers: { authkey: MSG91_AUTH_KEY } }
  );
}

module.exports = { generateOtp, sendOtpSms };
