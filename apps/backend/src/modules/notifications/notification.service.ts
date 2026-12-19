import nodemailer from 'nodemailer';
import { NotificationChannel, NotificationStatus } from '@prisma/client';
import { env } from '../../config/env';
import { logger } from '../../config/logger';
import { prisma } from '../../config/prisma';
import { buildWhatsAppOrderMessage, buildWhatsAppUrl } from '../../utils/helpers';
import { settingsService, type NotificationRuntimeConfig } from '../settings/settings.service';

export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
  text: string;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

class EmailNotificationProvider {
  async send(
    msg: EmailMessage,
    cfg: NotificationRuntimeConfig,
  ): Promise<{ sent: boolean; skipped?: boolean; error?: string }> {
    const configured = Boolean(
      cfg.smtpHost &&
        cfg.smtpHost !== 'smtp.example.com' &&
        cfg.smtpUser &&
        cfg.smtpUser !== 'your_smtp_user' &&
        cfg.smtpPass &&
        cfg.smtpPass !== 'your_smtp_password',
    );
    if (!configured) {
      logger.info({ to: msg.to, subject: msg.subject }, 'SMTP not configured — email skipped');
      return {
        sent: false,
        skipped: true,
        error: 'SMTP credentials not configured in Admin → Settings',
      };
    }

    try {
      const transporter = nodemailer.createTransport({
        host: cfg.smtpHost,
        port: cfg.smtpPort,
        secure: cfg.smtpSecure,
        auth: { user: cfg.smtpUser, pass: cfg.smtpPass },
      });

      await transporter.sendMail({
        from: `"${cfg.smtpFromName || env.APP_NAME}" <${cfg.smtpFromEmail || cfg.smtpUser}>`,
        to: msg.to,
        subject: msg.subject,
        html: msg.html,
        text: msg.text,
      });
      return { sent: true };
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown SMTP error';
      logger.error({ err, to: msg.to }, 'Failed to send email notification');
      return { sent: false, error: message };
    }
  }
}

class WhatsAppNotificationProvider {
  createOrderLink(params: {
    adminWhatsAppNumber: string;
    orderNumber: string;
    customerName: string;
    mobile: string;
    items: Array<{ name: string; quantity: number }>;
    grandTotal: number;
    currencySymbol: string;
  }) {
    const message = buildWhatsAppOrderMessage(params);
    const url = buildWhatsAppUrl(params.adminWhatsAppNumber, message);
    return { message, url };
  }

  /**
   * Sends a real WhatsApp message server-to-server via Meta WhatsApp Business Cloud API
   * using live configuration stored in Admin → Settings.
   */
  async sendViaCloudApi(
    params: {
      toDigits: string;
      message: string;
      orderNumber: string;
      customerName: string;
      grandTotalText: string;
    },
    cfg: NotificationRuntimeConfig,
  ): Promise<{ sent: boolean; skipped?: boolean; messageId?: string; error?: string }> {
    if (!cfg.whatsappApiEnabled || !cfg.whatsappPhoneNumberId || !cfg.whatsappAccessToken) {
      logger.info({ to: params.toDigits, orderNumber: params.orderNumber }, 'WhatsApp Cloud API not configured');
      return {
        sent: false,
        skipped: true,
        error: 'Enable WhatsApp Cloud API and save Phone Number ID + Access Token in Admin → Settings',
      };
    }

    const to = params.toDigits.replace(/[^0-9]/g, '');
    if (to.length < 8) {
      return { sent: false, error: 'Invalid admin WhatsApp number configured in Settings' };
    }

    const endpoint = `https://graph.facebook.com/${cfg.whatsappApiVersion || 'v21.0'}/${cfg.whatsappPhoneNumberId}/messages`;

    const body = cfg.whatsappTemplateName
      ? {
          messaging_product: 'whatsapp',
          to,
          type: 'template',
          template: {
            name: cfg.whatsappTemplateName,
            language: { code: cfg.whatsappTemplateLang || 'en_US' },
            components: [
              {
                type: 'body',
                parameters: [
                  { type: 'text', text: params.orderNumber },
                  { type: 'text', text: params.customerName },
                  { type: 'text', text: params.grandTotalText },
                ],
              },
            ],
          },
        }
      : {
          messaging_product: 'whatsapp',
          to,
          type: 'text',
          text: { body: params.message },
        };

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${cfg.whatsappAccessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      });

      const data = (await response.json().catch(() => ({}))) as {
        messages?: Array<{ id?: string }>;
        error?: { message?: string };
      };

      if (!response.ok) {
        const errMsg = data?.error?.message || `WhatsApp Cloud API returned HTTP ${response.status}`;
        logger.error({ errMsg, to, orderNumber: params.orderNumber }, 'WhatsApp Cloud API send failed');
        return { sent: false, error: errMsg };
      }

      const messageId = data?.messages?.[0]?.id;
      logger.info({ to, orderNumber: params.orderNumber, messageId }, 'Automatic WhatsApp notification sent');
      return { sent: true, messageId };
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Network error reaching WhatsApp Cloud API';
      logger.error({ err, to }, 'WhatsApp Cloud API request exception');
      return { sent: false, error: message };
    }
  }
}

const emailProvider = new EmailNotificationProvider();
const whatsappProvider = new WhatsAppNotificationProvider();

export const notificationService = {
  buildWhatsAppLink(params: Parameters<typeof whatsappProvider.createOrderLink>[0]) {
    return whatsappProvider.createOrderLink(params);
  },

  async sendTestWhatsApp() {
    const cfg = await settingsService.getNotificationRuntimeConfig();
    return whatsappProvider.sendViaCloudApi(
      {
        toDigits: cfg.adminWhatsAppNumber,
        message: 'Test notification: Your WhatsApp Business Cloud API is connected and working!',
        orderNumber: 'TEST-0001',
        customerName: 'Test Admin',
        grandTotalText: '₹100',
      },
      cfg,
    );
  },

  async sendTestEmail() {
    const cfg = await settingsService.getNotificationRuntimeConfig();
    return emailProvider.send(
      {
        to: cfg.adminNotificationEmail,
        subject: `Test Order Notification Email — ${env.APP_NAME}`,
        text: 'Your Email SMTP settings in Admin → Settings are configured and working properly!',
        html: `<div style="font-family:Arial,sans-serif;color:#0f172a;"><h2 style="color:#1b4332;">SMTP Connected</h2><p>Your Email SMTP settings in <strong>Admin → Settings</strong> are working properly!</p></div>`,
      },
      cfg,
    );
  },

  async sendPasswordResetEmail(to: string, name: string, resetUrl: string): Promise<boolean> {
    const cfg = await settingsService.getNotificationRuntimeConfig();
    const result = await emailProvider.send(
      {
        to,
        subject: `Reset your ${env.APP_NAME} password`,
        text: `Hello ${name},\n\nClick the link below to reset your password (expires in 1 hour):\n${resetUrl}\n\nIf you did not request this, please ignore this email.`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; color: #0f172a;">
            <h2 style="color: #1b4332;">Password Reset Request</h2>
            <p>Hello ${escapeHtml(name)},</p>
            <p>We received a request to reset your password. Click the button below (valid for 1 hour):</p>
            <p style="margin: 24px 0;">
              <a href="${escapeHtml(resetUrl)}" style="background: #1b4332; color: #ffffff; padding: 12px 24px; text-decoration: none; display: inline-block;">
                Reset Password
              </a>
            </p>
            <p style="font-size: 13px; color: #64748b;">If you did not request this, you can safely ignore this message.</p>
          </div>
        `,
      },
      cfg,
    );
    return result.sent;
  },

  async notifyNewOrder(params: {
    orderId: string;
    orderNumber: string;
    preferredChannel: NotificationChannel;
    adminEmail: string;
    adminWhatsAppNumber: string;
    currencySymbol: string;
    customerName: string;
    mobile: string;
    whatsappNumber: string;
    email: string | null;
    companyName: string | null;
    address: string;
    city: string;
    state: string;
    pincode: string;
    customerNotes: string | null;
    grandTotal: number;
    items: Array<{ name: string; sku: string; quantity: number; unitPrice: number; lineTotal: number }>;
  }): Promise<{ whatsappUrl: string; whatsappMessage: string; whatsappSent: boolean; emailSent: boolean }> {
    const cfg = await settingsService.getNotificationRuntimeConfig();

    const wa = whatsappProvider.createOrderLink({
      adminWhatsAppNumber: params.adminWhatsAppNumber,
      orderNumber: params.orderNumber,
      customerName: params.customerName,
      mobile: params.mobile,
      items: params.items.map((i) => ({ name: i.name, quantity: i.quantity })),
      grandTotal: params.grandTotal,
      currencySymbol: params.currencySymbol,
    });

    let whatsappSent = false;
    if (params.preferredChannel === 'WHATSAPP' || params.preferredChannel === 'BOTH') {
      const formattedTotal = `${params.currencySymbol}${Number(params.grandTotal).toFixed(2).replace(/\.00$/, '')}`;
      const waResult = await whatsappProvider.sendViaCloudApi(
        {
          toDigits: params.adminWhatsAppNumber,
          message: wa.message,
          orderNumber: params.orderNumber,
          customerName: params.customerName,
          grandTotalText: formattedTotal,
        },
        cfg,
      );

      whatsappSent = waResult.sent;

      await prisma.notificationLog.create({
        data: {
          orderId: params.orderId,
          channel: NotificationChannel.WHATSAPP,
          recipient: params.adminWhatsAppNumber,
          subject: waResult.sent
            ? `Order ${params.orderNumber} sent automatically via WhatsApp API`
            : `Order ${params.orderNumber} WhatsApp notification`,
          status: waResult.sent
            ? NotificationStatus.SENT
            : waResult.skipped
              ? NotificationStatus.SKIPPED
              : NotificationStatus.FAILED,
          payload: { message: wa.message, url: wa.url, messageId: waResult.messageId ?? null },
          errorMessage: waResult.error ?? null,
          sentAt: waResult.sent ? new Date() : null,
        },
      });
    }

    let emailSent = false;
    if (params.preferredChannel === 'EMAIL' || params.preferredChannel === 'BOTH') {
      const adminOrderUrl = `${env.FRONTEND_URL}/admin/orders/${params.orderId}`;
      const rowsHtml = params.items
        .map(
          (item) => `
          <tr>
            <td style="padding: 8px; border-bottom: 1px solid #e2e8f0;">${escapeHtml(item.name)} <br/><small style="color:#64748b;">SKU: ${escapeHtml(item.sku)}</small></td>
            <td style="padding: 8px; border-bottom: 1px solid #e2e8f0; text-align:center;">${item.quantity}</td>
            <td style="padding: 8px; border-bottom: 1px solid #e2e8f0; text-align:right;">${escapeHtml(params.currencySymbol)}${item.lineTotal.toFixed(2)}</td>
          </tr>`,
        )
        .join('');

      const html = `
        <div style="font-family: Arial, sans-serif; max-width: 640px; margin: 0 auto; color: #0f172a;">
          <h2 style="color: #1b4332; margin-bottom: 4px;">New Order Received — ${escapeHtml(params.orderNumber)}</h2>
          <p style="color: #475569; margin-top: 0;">Total Amount: <strong>${escapeHtml(params.currencySymbol)}${params.grandTotal.toFixed(2)}</strong></p>
          <div style="background: #f8fafc; padding: 14px; margin: 16px 0; border: 1px solid #e2e8f0;">
            <p style="margin: 4px 0;"><strong>Customer:</strong> ${escapeHtml(params.customerName)}</p>
            <p style="margin: 4px 0;"><strong>Mobile:</strong> ${escapeHtml(params.mobile)}</p>
            ${params.email ? `<p style="margin: 4px 0;"><strong>Email:</strong> ${escapeHtml(params.email)}</p>` : ''}
            <p style="margin: 4px 0;"><strong>Address:</strong> ${escapeHtml(params.address)}, ${escapeHtml(params.city)}, ${escapeHtml(params.state)} - ${escapeHtml(params.pincode)}</p>
          </div>
          <table style="width: 100%; border-collapse: collapse; margin: 16px 0;">
            <thead>
              <tr style="background: #f1f5f9;">
                <th style="padding: 8px; text-align:left;">Product</th>
                <th style="padding: 8px; text-align:center;">Qty</th>
                <th style="padding: 8px; text-align:right;">Total</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
          <p style="margin-top: 24px;">
            <a href="${escapeHtml(adminOrderUrl)}" style="background:#1b4332;color:#fff;padding:12px 20px;text-decoration:none;display:inline-block;">
              View Order in Admin Dashboard
            </a>
          </p>
        </div>
      `;

      const text = [
        `New Order: ${params.orderNumber}`,
        `Customer: ${params.customerName}`,
        `Mobile: ${params.mobile}`,
        `Address: ${params.address}, ${params.city}, ${params.state} - ${params.pincode}`,
        '',
        'Items:',
        ...params.items.map((i) => `- ${i.name} (${i.sku}) x ${i.quantity} = ${params.currencySymbol}${i.lineTotal.toFixed(2)}`),
        '',
        `Total: ${params.currencySymbol}${params.grandTotal.toFixed(2)}`,
        `Admin Link: ${adminOrderUrl}`,
      ].join('\n');

      const res = await emailProvider.send(
        {
          to: params.adminEmail,
          subject: `New Order ${params.orderNumber} — ${params.customerName}`,
          html,
          text,
        },
        cfg,
      );

      emailSent = res.sent;
      await prisma.notificationLog.create({
        data: {
          orderId: params.orderId,
          channel: NotificationChannel.EMAIL,
          recipient: params.adminEmail,
          subject: `New Order ${params.orderNumber}`,
          status: res.sent
            ? NotificationStatus.SENT
            : res.skipped
              ? NotificationStatus.SKIPPED
              : NotificationStatus.FAILED,
          errorMessage: res.error ?? null,
          sentAt: res.sent ? new Date() : null,
        },
      });
    }

    const overallStatus = whatsappSent || emailSent ? NotificationStatus.SENT : NotificationStatus.PENDING;
    await prisma.order.update({
      where: { id: params.orderId },
      data: { notificationStatus: overallStatus },
    });

    return { whatsappUrl: wa.url, whatsappMessage: wa.message, whatsappSent, emailSent };
  },
};
