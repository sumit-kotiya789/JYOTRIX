import nodemailer from "nodemailer";

const transport = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT ?? 587),
  secure: Number(process.env.SMTP_PORT) === 465,
  auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
});

const TEXT = {
  verify: {
    en: {
      subject: "Confirm your Jyotrix email",
      body: "Open this link to confirm your email address:",
      button: "Confirm email",
    },
    hi: { subject: "ज्योत्रिक्स ईमेल की पुष्टि करें", body: "अपना ईमेल पता पुष्ट करने के लिए यह लिंक खोलें:", button: "ईमेल पुष्ट करें" },
  },
  invite: {
    en: {
      subject: "Your Jyotrix Pro account",
      body: "An administrator created a Jyotrix Pro (Pandit) account for you. Open this link within 1 hour to set your password:",
      button: "Set password",
    },
    hi: {
      subject: "आपका ज्योत्रिक्स प्रो खाता",
      body: "एक व्यवस्थापक ने आपके लिए ज्योत्रिक्स प्रो (पंडित) खाता बनाया है। पासवर्ड बनाने के लिए यह लिंक 1 घंटे के भीतर खोलें:",
      button: "पासवर्ड बनाएँ",
    },
  },
  reset: {
    en: {
      subject: "Reset your Jyotrix password",
      body: "Open this link within 1 hour to set a new password:",
      button: "Set new password",
    },
    hi: {
      subject: "ज्योत्रिक्स पासवर्ड बदलें",
      body: "नया पासवर्ड बनाने के लिए यह लिंक 1 घंटे के भीतर खोलें:",
      button: "नया पासवर्ड बनाएँ",
    },
  },
} as const;

const escapeHtml = (s: string) =>
  s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

export async function sendAuthMail(kind: keyof typeof TEXT, to: string, url: string, locale: string | undefined) {
  const t = TEXT[kind][locale === "hi" ? "hi" : "en"];
  const href = escapeHtml(url);
  await transport.sendMail({
    from: process.env.MAIL_FROM,
    to,
    subject: t.subject,
    text: `${t.body}\n\n${url}\n\n— Jyotrix`,
    html: `<p>${t.body}</p><p><a href="${href}">${t.button}</a></p><p style="color:#888;font-size:12px">${href}</p><p>— Jyotrix</p>`,
  });
}
