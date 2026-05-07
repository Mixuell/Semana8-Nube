const nodemailer = require("nodemailer");

function generateMfaCode() {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

async function sendMfaCodeByEmail(to, code) {
  const host = process.env.SMTP_HOST || "";
  const user = process.env.SMTP_USER || "";
  const pass = process.env.SMTP_PASS || "";
  const isPlaceholder =
    user.includes("example.com") || pass === "tu_password" || host.includes("smtp.gmail.com");

  if (!host || !user || !pass || isPlaceholder) {
    console.log(`[MFA DEV] Codigo MFA para ${to}: ${code}`);
    return;
  }

  try {
    const transporter = nodemailer.createTransport({
      host,
      port: Number(process.env.SMTP_PORT || 587),
      secure: String(process.env.SMTP_SECURE).toLowerCase() === "true",
      auth: {
        user,
        pass
      }
    });

    await transporter.sendMail({
      from: process.env.SMTP_FROM,
      to,
      subject: "Codigo MFA TechStore",
      text: `Tu codigo MFA es ${code}. Vence en 5 minutos.`
    });
  } catch (error) {
    console.log(`[MFA DEV] Codigo MFA para ${to}: ${code}`);
  }
}

module.exports = {
  generateMfaCode,
  sendMfaCodeByEmail
};
