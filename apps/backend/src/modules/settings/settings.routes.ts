import { Router } from 'express';
import { settingsService } from './settings.service';
import { notificationService } from '../notifications/notification.service';
import { sendSuccess, asyncHandler } from '../../utils/response';
import { requireAuth, requirePermission } from '../../middlewares/auth.middleware';
import { validate } from '../../middlewares/validate.middleware';
import { updateSettingsSchema } from '@hike/shared-validation';
import { logAdminActivity } from '../activity/activity.service';
import { BadRequestError } from '../../utils/errors';

export const publicSettingsRouter = Router();

publicSettingsRouter.get(
  '/',
  asyncHandler(async (_req, res) => {
    const settings = await settingsService.getPublicSettings();
    sendSuccess(res, settings);
  }),
);

export const adminSettingsRouter = Router();

adminSettingsRouter.get(
  '/',
  requireAuth,
  requirePermission('settings:read'),
  asyncHandler(async (_req, res) => {
    const settings = await settingsService.getAdminSettings();
    sendSuccess(res, settings);
  }),
);

adminSettingsRouter.put(
  '/',
  requireAuth,
  requirePermission('settings:write'),
  validate({ body: updateSettingsSchema }),
  asyncHandler(async (req, res) => {
    const settings = await settingsService.updateSettings(req.body, req.user!.sub);
    await logAdminActivity({
      action: 'SETTINGS_UPDATED',
      entityType: 'site_settings',
      metadata: { keys: Object.keys(req.body) },
      req,
    });
    sendSuccess(res, settings, 'Settings saved successfully');
  }),
);

adminSettingsRouter.post(
  '/test-whatsapp',
  requireAuth,
  requirePermission('settings:write'),
  asyncHandler(async (_req, res) => {
    const result = await notificationService.sendTestWhatsApp();
    if (!result.sent) {
      throw new BadRequestError(result.error || 'Failed to send test WhatsApp message');
    }
    sendSuccess(res, { sent: true, messageId: result.messageId }, 'Test WhatsApp message sent successfully!');
  }),
);

adminSettingsRouter.post(
  '/test-email',
  requireAuth,
  requirePermission('settings:write'),
  asyncHandler(async (_req, res) => {
    const result = await notificationService.sendTestEmail();
    if (!result.sent) {
      throw new BadRequestError(result.error || 'Failed to send test email');
    }
    sendSuccess(res, { sent: true }, 'Test email sent successfully!');
  }),
);
