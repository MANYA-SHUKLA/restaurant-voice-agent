/**
 * Email receipt (Nodemailer) for booking confirmation.
 */
const nodemailer = require('nodemailer');

const hasSmtp = !!(process.env.SMTP_USER && process.env.SMTP_PASS);
const transporter = hasSmtp
  ? nodemailer.createTransport({
      host: process.env.SMTP_HOST || 'smtp.gmail.com',
      port: parseInt(process.env.SMTP_PORT || '587', 10),
      secure: process.env.SMTP_SECURE === 'true',
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
    })
  : null;

/**
 * Send SMS – not implemented. No-op.
 */
async function sendSMS(to, body) {
  return { success: false, error: 'SMS not configured' };
}

/**
 * Send email via Nodemailer.
 */
async function sendEmail(to, subject, html) {
  if (!transporter || !to) return { success: false, error: 'Email not configured' };
  try {
    await transporter.sendMail({
      from: process.env.SMTP_FROM || process.env.SMTP_USER,
      to,
      subject,
      html
    });
    return { success: true };
  } catch (err) {
    console.error('Nodemailer error:', err.message);
    return { success: false, error: err.message };
  }
}

/**
 * Send booking receipt by email (Nodemailer). Returns { success, error? }.
 */
async function sendBookingConfirmation(booking) {
  const dateStr = new Date(booking.bookingDate).toLocaleDateString('en-US', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });
  const weatherRow = booking.weatherInfo?.condition
    ? `<tr><td style="padding:8px 12px;border-bottom:1px solid #eee;">Weather</td><td style="padding:8px 12px;border-bottom:1px solid #eee;">${booking.weatherInfo.condition}, ${booking.weatherInfo.temperature}°C — ${booking.weatherInfo.suggestion || ''}</td></tr>`
    : '';
  const html = `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><title>Booking Receipt</title></head>
<body style="font-family:system-ui,sans-serif;max-width:520px;margin:0 auto;padding:24px;color:#333;">
  <div style="border:1px solid #e5e7eb;border-radius:8px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,0.08);">
    <div style="background:linear-gradient(135deg,#b45309 0%,#d97706 100%);color:#fff;padding:20px;text-align:center;">
      <h1 style="margin:0;font-size:1.5rem;">Booking Receipt</h1>
      <p style="margin:8px 0 0 0;opacity:0.95;">Restaurant Booking</p>
    </div>
    <div style="padding:20px;">
      <p style="margin:0 0 16px 0;">Hi ${booking.customerName},</p>
      <p style="margin:0 0 16px 0;color:#6b7280;">Your table reservation is confirmed. Details below.</p>
      <table style="width:100%;border-collapse:collapse;font-size:14px;">
        <tr><td style="padding:8px 12px;border-bottom:1px solid #eee;">Booking ID</td><td style="padding:8px 12px;border-bottom:1px solid #eee;"><strong>${booking.bookingId}</strong></td></tr>
        <tr><td style="padding:8px 12px;border-bottom:1px solid #eee;">Date</td><td style="padding:8px 12px;border-bottom:1px solid #eee;">${dateStr}</td></tr>
        <tr><td style="padding:8px 12px;border-bottom:1px solid #eee;">Time</td><td style="padding:8px 12px;border-bottom:1px solid #eee;">${booking.bookingTime}</td></tr>
        <tr><td style="padding:8px 12px;border-bottom:1px solid #eee;">Guests</td><td style="padding:8px 12px;border-bottom:1px solid #eee;">${booking.numberOfGuests}</td></tr>
        <tr><td style="padding:8px 12px;border-bottom:1px solid #eee;">Cuisine</td><td style="padding:8px 12px;border-bottom:1px solid #eee;">${booking.cuisinePreference || 'Other'}</td></tr>
        <tr><td style="padding:8px 12px;border-bottom:1px solid #eee;">Seating</td><td style="padding:8px 12px;border-bottom:1px solid #eee;">${booking.seatingPreference || 'Any'}</td></tr>
        ${booking.specialRequests ? `<tr><td style="padding:8px 12px;border-bottom:1px solid #eee;">Special requests</td><td style="padding:8px 12px;border-bottom:1px solid #eee;">${booking.specialRequests}</td></tr>` : ''}
        ${weatherRow}
      </table>
      <p style="margin:20px 0 0 0;color:#6b7280;font-size:13px;">Thank you for your reservation. We look forward to seeing you!</p>
    </div>
  </div>
</body>
</html>`;
  const results = { sms: { success: false }, email: { success: false } };
  if (booking.email) {
    results.email = await sendEmail(booking.email, `Booking Receipt - ${booking.bookingId}`, html);
  }
  return results;
}

module.exports = {
  sendSMS,
  sendEmail,
  sendBookingConfirmation
};
