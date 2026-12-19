import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Save, Upload, Send, CheckCircle2 } from 'lucide-react';
import { toast } from 'sonner';
import { api, getApiErrorMessage } from '@/lib/api';
import type { AdminSiteSettingsDTO, ApiResponse, MediaAssetDTO, NotificationChannel } from '@hike/shared-types';
import { Button } from '@/components/ui/button';
import { Badge, Card, Input, Label, Select, Spinner, Textarea } from '@/components/ui/primitives';

type SettingsFormState = Partial<AdminSiteSettingsDTO> & {
  whatsappAccessToken?: string;
  smtpPass?: string;
};

export function AdminSettingsPage() {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<SettingsFormState>({});
  const [uploadingLogo, setUploadingLogo] = useState(false);

  const { data: settings, isLoading } = useQuery({
    queryKey: ['admin-settings'],
    queryFn: async () => (await api.get<ApiResponse<AdminSiteSettingsDTO>>('/admin/settings')).data.data,
  });

  useEffect(() => {
    if (settings) {
      setForm({
        ...settings,
        whatsappAccessToken: '',
        smtpPass: '',
      });
    }
  }, [settings]);

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingLogo(true);
    try {
      const fd = new FormData();
      fd.append('entityType', 'LOGO');
      fd.append('images', file);
      const { data } = await api.post<ApiResponse<MediaAssetDTO[]>>('/admin/media/upload', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      if (data.data[0]?.imageUrl) {
        setForm((prev) => ({ ...prev, logoUrl: data.data[0].imageUrl }));
        toast.success('Logo uploaded! Click "Save Settings" to apply.');
      }
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setUploadingLogo(false);
      e.target.value = '';
    }
  };

  const mutation = useMutation({
    mutationFn: async () => {
      const {
        hasWhatsappAccessToken: _hwa,
        hasSmtpPass: _hsp,
        ...payload
      } = form;
      return api.put('/admin/settings', payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-settings'] });
      queryClient.invalidateQueries({ queryKey: ['public-settings'] });
      toast.success('Settings saved! Changes take effect immediately.');
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const testWhatsAppMutation = useMutation({
    mutationFn: async () => api.post('/admin/settings/test-whatsapp'),
    onSuccess: () => toast.success('Test WhatsApp message sent! Check your phone.'),
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const testEmailMutation = useMutation({
    mutationFn: async () => api.post('/admin/settings/test-email'),
    onSuccess: () => toast.success('Test email sent! Check your inbox.'),
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  if (isLoading) return <div className="flex justify-center py-24"><Spinner /></div>;

  const setField = <K extends keyof SettingsFormState>(key: K, value: SettingsFormState[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        mutation.mutate();
      }}
      className="space-y-6 w-full"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-display font-bold text-slate-900">Store Settings</h1>
          <p className="text-sm text-slate-500">
            Configure store identity, WhatsApp Cloud API, Email SMTP, and shipping directly — no .env editing needed.
          </p>
        </div>
        <Button type="submit" disabled={mutation.isPending}>
          <Save className="h-4 w-4" /> {mutation.isPending ? 'Saving...' : 'Save Settings'}
        </Button>
      </div>

      {/* General & Contact */}
      <Card className="p-6 space-y-4">
        <h2 className="font-semibold text-slate-900">General & Contact</h2>
        <div className="grid sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label>Store Name</Label>
            <Input value={form.storeName || ''} onChange={(e) => setField('storeName', e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Tagline</Label>
            <Input value={form.storeTagline || ''} onChange={(e) => setField('storeTagline', e.target.value)} />
          </div>
          <div className="space-y-2 sm:col-span-2 pt-2 border-t border-slate-100">
            <Label>Store Logo (Cloudinary Upload)</Label>
            <div className="flex flex-wrap items-center gap-3">
              <label className="cursor-pointer shrink-0">
                <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={handleLogoUpload} />
                <span className="h-10 inline-flex items-center gap-2 px-4 border border-brand-200 bg-brand-50 text-brand-700 text-sm font-medium hover:bg-brand-100">
                  {uploadingLogo ? <Spinner className="h-4 w-4" /> : <Upload className="h-4 w-4" />}
                  {uploadingLogo ? 'Uploading...' : form.logoUrl ? 'Replace Logo' : 'Upload Logo'}
                </span>
              </label>
              {form.logoUrl && (
                <div className="flex items-center gap-3 p-1.5 pr-3 border bg-slate-50">
                  <img src={form.logoUrl} alt="Logo preview" className="h-10 w-auto object-contain bg-white border p-1" />
                  <button type="button" onClick={() => setField('logoUrl', '')} className="text-xs text-rose-600 hover:underline">
                    Remove
                  </button>
                </div>
              )}
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Contact Phone</Label>
            <Input value={form.contactPhone || ''} onChange={(e) => setField('contactPhone', e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Public Contact Email</Label>
            <Input type="email" value={form.contactEmail || ''} onChange={(e) => setField('contactEmail', e.target.value)} />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label>Business Address</Label>
            <Input value={form.address || ''} onChange={(e) => setField('address', e.target.value)} />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label>Business Hours</Label>
            <Input value={form.businessHours || ''} onChange={(e) => setField('businessHours', e.target.value)} />
          </div>
        </div>
      </Card>

      {/* Order Notification Configuration */}
      <Card className="p-6 space-y-4">
        <h2 className="font-semibold text-slate-900">Order Notification Preferences</h2>
        <div className="grid sm:grid-cols-3 gap-4">
          <div className="space-y-1.5">
            <Label>Preferred Notification Method</Label>
            <Select
              value={form.notificationMethod || 'BOTH'}
              onChange={(e) => setField('notificationMethod', e.target.value as NotificationChannel)}
            >
              <option value="BOTH">Both WhatsApp & Email</option>
              <option value="WHATSAPP">WhatsApp Only</option>
              <option value="EMAIL">Email Only</option>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Admin WhatsApp Number (digits only)</Label>
            <Input
              value={form.whatsappNumber || ''}
              onChange={(e) => setField('whatsappNumber', e.target.value.replace(/[^0-9]/g, ''))}
              placeholder="919023979663"
            />
          </div>
          <div className="space-y-1.5">
            <Label>Admin Order Notification Email</Label>
            <Input
              type="email"
              value={form.adminNotificationEmail || ''}
              onChange={(e) => setField('adminNotificationEmail', e.target.value)}
            />
          </div>
        </div>
      </Card>

      {/* Automatic WhatsApp Business Cloud API */}
      <Card className="p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-semibold text-slate-900">WhatsApp Business Cloud API (Auto-Send)</h2>
              {settings?.hasWhatsappAccessToken && settings?.whatsappApiEnabled && (
                <Badge variant="success"><CheckCircle2 className="h-3 w-3 mr-1" /> Configured</Badge>
              )}
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Automatically sends new order messages server-to-server to your Admin WhatsApp Number (no user click needed). Save settings first, then click Test.
            </p>
          </div>
          <Button
            type="button"
            variant="whatsapp"
            size="sm"
            disabled={testWhatsAppMutation.isPending}
            onClick={() => testWhatsAppMutation.mutate()}
          >
            <Send className="h-4 w-4" /> {testWhatsAppMutation.isPending ? 'Sending...' : 'Send Test WhatsApp'}
          </Button>
        </div>

        <label className="flex items-center gap-2 text-sm font-medium text-slate-800 cursor-pointer">
          <input
            type="checkbox"
            checked={Boolean(form.whatsappApiEnabled)}
            onChange={(e) => setField('whatsappApiEnabled', e.target.checked)}
          />
          Enable Automatic WhatsApp Delivery
        </label>

        <div className="grid sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label>Phone Number ID</Label>
            <Input
              value={form.whatsappPhoneNumberId || ''}
              onChange={(e) => setField('whatsappPhoneNumberId', e.target.value)}
              placeholder="e.g. 123456789012345"
            />
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label>Access Token</Label>
              {settings?.hasWhatsappAccessToken && (
                <span className="text-[11px] text-emerald-700 font-medium">Saved ✓ (leave blank to keep)</span>
              )}
            </div>
            <Input
              type="password"
              value={form.whatsappAccessToken || ''}
              onChange={(e) => setField('whatsappAccessToken', e.target.value)}
              placeholder={settings?.hasWhatsappAccessToken ? '••••••••••••••••' : 'Paste Meta Access Token'}
            />
          </div>
          <div className="space-y-1.5">
            <Label>API Version</Label>
            <Input
              value={form.whatsappApiVersion || 'v21.0'}
              onChange={(e) => setField('whatsappApiVersion', e.target.value)}
              placeholder="v21.0"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Template Name (Optional)</Label>
              <Input
                value={form.whatsappTemplateName || ''}
                onChange={(e) => setField('whatsappTemplateName', e.target.value)}
                placeholder="new_order_alert"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Template Lang</Label>
              <Input
                value={form.whatsappTemplateLang || 'en_US'}
                onChange={(e) => setField('whatsappTemplateLang', e.target.value)}
                placeholder="en_US"
              />
            </div>
          </div>
        </div>
      </Card>

      {/* Email SMTP Settings */}
      <Card className="p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-semibold text-slate-900">Email SMTP Settings (Auto-Send)</h2>
              {settings?.hasSmtpPass && settings?.smtpHost && (
                <Badge variant="success"><CheckCircle2 className="h-3 w-3 mr-1" /> Configured</Badge>
              )}
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              For Gmail: Host <code>smtp.gmail.com</code>, Port <code>587</code>, User <code>hifefnb@gmail.com</code>, and your 16-char Google App Password.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={testEmailMutation.isPending}
            onClick={() => testEmailMutation.mutate()}
          >
            <Send className="h-4 w-4" /> {testEmailMutation.isPending ? 'Sending...' : 'Send Test Email'}
          </Button>
        </div>

        <div className="grid sm:grid-cols-3 gap-4">
          <div className="space-y-1.5 sm:col-span-2">
            <Label>SMTP Host</Label>
            <Input
              value={form.smtpHost || ''}
              onChange={(e) => setField('smtpHost', e.target.value)}
              placeholder="smtp.gmail.com"
            />
          </div>
          <div className="space-y-1.5">
            <Label>SMTP Port</Label>
            <Input
              type="number"
              value={form.smtpPort ?? 587}
              onChange={(e) => setField('smtpPort', Number(e.target.value))}
              placeholder="587"
            />
          </div>
          <div className="space-y-1.5">
            <Label>SMTP Username / Email</Label>
            <Input
              value={form.smtpUser || ''}
              onChange={(e) => setField('smtpUser', e.target.value)}
              placeholder="hifefnb@gmail.com"
            />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <div className="flex items-center justify-between">
              <Label>SMTP Password / App Password</Label>
              {settings?.hasSmtpPass && (
                <span className="text-[11px] text-emerald-700 font-medium">Saved ✓ (leave blank to keep)</span>
              )}
            </div>
            <Input
              type="password"
              value={form.smtpPass || ''}
              onChange={(e) => setField('smtpPass', e.target.value)}
              placeholder={settings?.hasSmtpPass ? '••••••••••••••••' : '16-character Gmail App Password'}
            />
          </div>
          <div className="space-y-1.5">
            <Label>From Name</Label>
            <Input
              value={form.smtpFromName || ''}
              onChange={(e) => setField('smtpFromName', e.target.value)}
              placeholder="Hike Essentials Orders"
            />
          </div>
          <div className="space-y-1.5">
            <Label>From Email</Label>
            <Input
              type="email"
              value={form.smtpFromEmail || ''}
              onChange={(e) => setField('smtpFromEmail', e.target.value)}
              placeholder="hifefnb@gmail.com"
            />
          </div>
          <div className="flex items-end pb-2">
            <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(form.smtpSecure)}
                onChange={(e) => setField('smtpSecure', e.target.checked)}
              />
              Use SSL/TLS (port 465)
            </label>
          </div>
        </div>
      </Card>

      {/* Currency & Shipping */}
      <Card className="p-6 space-y-4">
        <h2 className="font-semibold text-slate-900">Currency & Shipping</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="space-y-1.5">
            <Label>Currency Symbol</Label>
            <Input value={form.currencySymbol || '₹'} onChange={(e) => setField('currencySymbol', e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Currency Code</Label>
            <Input value={form.currencyCode || 'INR'} onChange={(e) => setField('currencyCode', e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Flat Shipping Charge</Label>
            <Input type="number" min="0" value={form.shippingCharge ?? 0} onChange={(e) => setField('shippingCharge', Number(e.target.value))} />
          </div>
          <div className="space-y-1.5">
            <Label>Free Shipping Threshold</Label>
            <Input type="number" min="0" value={form.freeShippingThreshold ?? 0} onChange={(e) => setField('freeShippingThreshold', Number(e.target.value))} />
          </div>
        </div>
      </Card>

      {/* SEO */}
      <Card className="p-6 space-y-4">
        <h2 className="font-semibold text-slate-900">Default SEO Metadata</h2>
        <div className="grid sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label>Default SEO Title</Label>
            <Input value={form.seoDefaultTitle || ''} onChange={(e) => setField('seoDefaultTitle', e.target.value)} />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label>Default SEO Description</Label>
            <Textarea rows={2} value={form.seoDefaultDescription || ''} onChange={(e) => setField('seoDefaultDescription', e.target.value)} />
          </div>
        </div>
      </Card>
    </form>
  );
}
