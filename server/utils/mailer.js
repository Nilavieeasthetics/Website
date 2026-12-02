import nodemailer from 'nodemailer';

const DEFAULT_ADMIN_EMAIL = 'nilavieeastheticisandbeautystu@gmail.com';

/**
 * Sends a 6-digit password reset OTP email to the admin inbox.
 * Uses SMTP (Gmail App Password by default) or Resend API when configured.
 */
export async function sendAdminOtpEmail({ to, otp }) {
  const fromEmail = (process.env.SMTP_USER || process.env.MAIL_FROM || DEFAULT_ADMIN_EMAIL).trim();
  const subject = 'Nilaviee Studio Admin — Password Reset OTP';
  const text = [
    'Nilaviee Aesthetics & Beauty Studio — Admin Portal',
    '',
    `Your password reset OTP code is: ${otp}`,
    '',
    'This OTP is valid for 10 minutes. Do not share this code with anyone.',
    'If you did not request a password reset, you can safely ignore this email.'
  ].join('\n');

  const html = `
    <div style="font-family: 'DM Sans', Arial, sans-serif; max-width: 480px; margin: 0 auto; padding: 28px; background: #FAF7F3; border: 1px solid #E6DCE9; border-radius: 12px; color: #28132F;">
      <p style="margin: 0 0 8px; font-size: 12px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #8A6A2C;">
        Nilaviee Aesthetics &amp; Beauty Studio
      </p>
      <h2 style="margin: 0 0 14px; font-size: 22px; color: #351044;">Admin Password Reset OTP</h2>
      <p style="margin: 0 0 18px; font-size: 14px; line-height: 1.55; color: #5B4A66;">
        Use the 6-digit verification code below to set a new administrator password and sign in:
      </p>
      <div style="margin: 0 0 20px; padding: 16px; text-align: center; background: #FFFFFF; border: 1px solid #D9CEDD; border-radius: 10px; font-size: 30px; font-weight: 700; letter-spacing: 0.28em; color: #351044;">
        ${otp}
      </div>
      <p style="margin: 0; font-size: 12px; line-height: 1.5; color: #766D79;">
        This code expires in 10 minutes. If you did not request this reset, please ignore this email.
      </p>
    </div>
  `;

  if (process.env.RESEND_API_KEY) {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        from: process.env.MAIL_FROM || `Nilaviee Studio <${fromEmail}>`,
        to: [to],
        subject,
        text,
        html
      })
    });
    if (!res.ok) {
      const errBody = await res.text().catch(() => '');
      throw new Error(`Email delivery failed (${res.status}): ${errBody}`);
    }
    return { provider: 'resend' };
  }

  const smtpPass = process.env.SMTP_PASS || process.env.GMAIL_APP_PASSWORD || '';
  if (!smtpPass) {
    const err = new Error(
      `Email OTP sender is not configured on the server. Add SMTP_USER (${fromEmail}) and SMTP_PASS (Gmail App Password) to your server environment variables.`
    );
    err.code = 'MAIL_NOT_CONFIGURED';
    throw err;
  }

  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: Number(process.env.SMTP_PORT || 465),
    secure: process.env.SMTP_SECURE ? process.env.SMTP_SECURE === 'true' : Number(process.env.SMTP_PORT || 465) === 465,
    auth: {
      user: fromEmail,
      pass: smtpPass
    }
  });

  await transporter.sendMail({
    from: `"Nilaviee Studio Admin" <${fromEmail}>`,
    to,
    subject,
    text,
    html
  });

  return { provider: 'smtp' };
}
