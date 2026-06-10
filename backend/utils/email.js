const nodemailer = require('nodemailer');
const fs = require('fs');
const path = require('path');

// Configure transporter if credentials are provided
let transporter = null;

const emailUser = process.env.EMAIL_USER;
const emailPass = process.env.EMAIL_PASS;
const smtpHost = process.env.SMTP_HOST || 'smtp.gmail.com';
const smtpPort = parseInt(process.env.SMTP_PORT || '587');

if (emailUser && emailPass) {
  transporter = nodemailer.createTransport({
    host: smtpHost,
    port: smtpPort,
    secure: smtpPort === 465, // true for 465, false for other ports
    auth: {
      user: emailUser,
      pass: emailPass
    }
  });
}

/**
 * Sends an email with the verification code.
 * Falls back to mock logging if credentials are not configured.
 * @param {string} to - Recipient email address
 * @param {string} code - Verification code
 */
async function sendResetCodeEmail(to, code) {
  const timestamp = new Date().toISOString();
  
  // Always log to mock file for local history/debugging
  const logMessage = `
[${timestamp}]
Destinatario: ${to}
Asunto: Código de recuperación de contraseña - Brotify
Mensaje: Tu código de recuperación de contraseña es: ${code}
Este código tiene una validez de 15 minutos.
-------------------------------------------------------------
`;

  const logFilePath = path.join(__dirname, '..', 'mock-emails.log');
  try {
    fs.appendFileSync(logFilePath, logMessage, 'utf8');
  } catch (error) {
    console.error('Error writing mock email to log file:', error);
  }

  // Check if real email sender is configured
  if (transporter) {
    try {
      await transporter.sendMail({
        from: `"Brotify" <${emailUser}>`,
        to: to,
        subject: 'Código de recuperación de contraseña - Brotify',
        text: `Tu código de recuperación de contraseña es: ${code}\nEste código tiene una validez de 15 minutos.`,
        html: `
          <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px;">
            <h2 style="color: #10b981; text-align: center;">Brotify</h2>
            <p>Hola,</p>
            <p>Hemos recibido una solicitud para restablecer la contraseña de tu cuenta en Brotify.</p>
            <p>Tu código de recuperación es:</p>
            <div style="font-size: 24px; font-weight: bold; text-align: center; letter-spacing: 2px; padding: 15px; margin: 20px 0; background-color: #f8fafc; border-radius: 6px; color: #0f172a;">
              ${code}
            </div>
            <p style="color: #64748b; font-size: 14px;">Este código tiene una validez de 15 minutos. Si no solicitaste este cambio, puedes ignorar este correo de forma segura.</p>
          </div>
        `
      });
      console.log(`\n📧 [EMAIL SENT] Real email sent to ${to}\n`);
    } catch (error) {
      console.error(`❌ Error sending real email to ${to}:`, error);
      // Fallback log to console
      console.log(`\n=== [MOCK EMAIL FALLBACK] ===\nTo: ${to}\nCode: ${code}\n=============================\n`);
    }
  } else {
    // If not configured, print mock console log
    console.log(`\n=== [MOCK EMAIL SENT] ===\nTo: ${to}\nCode: ${code}\n=========================\n`);
  }
}

module.exports = {
  sendResetCodeEmail
};
