import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Upload, Trash2, Copy, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { api, getApiErrorMessage } from '@/lib/api';
import type { ApiResponse, BannerDTO, MediaAssetDTO } from '@hike/shared-types';
import { Button } from '@/components/ui/button';
import { Badge, Card, Input, Label, Select, Spinner } from '@/components/ui/primitives';

export function AdminMediaPage() {
  const queryClient = useQueryClient();
  const [uploading, setUploading] = useState(false);

  const [bannerTitle, setBannerTitle] = useState('');
  const [bannerSubtitle, setBannerSubtitle] = useState('');
  const [bannerTextColor, setBannerTextColor] = useState('#FFFFFF');
  const [bannerImage, setBannerImage] = useState('');
  const [bannerPublicId, setBannerPublicId] = useState<string | null>(null);
  const [uploadingBanner, setUploadingBanner] = useState(false);
  const [bannerPlacement, setBannerPlacement] = useState<'HERO' | 'PROMO'>('HERO');
  const [bannerCtaText, setBannerCtaText] = useState('Explore Catalog');
  const [bannerCtaLink, setBannerCtaLink] = useState('/products');

  const { data: assets = [], isLoading: loadingAssets } = useQuery({
    queryKey: ['admin-media'],
    queryFn: async () => (await api.get<ApiResponse<MediaAssetDTO[]>>('/admin/media?limit=48')).data.data,
  });

  const { data: banners = [] } = useQuery({
    queryKey: ['admin-banners'],
    queryFn: async () => (await api.get<ApiResponse<BannerDTO[]>>('/admin/banners')).data.data,
  });

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files?.length) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('entityType', 'BANNER');
      Array.from(e.target.files).forEach((f) => fd.append('images', f));
      await api.post('/admin/media/upload', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      queryClient.invalidateQueries({ queryKey: ['admin-media'] });
      toast.success('Uploaded to Cloudinary');
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const deleteAsset = useMutation({
    mutationFn: async (id: string) => api.delete(`/admin/media/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-media'] });
      toast.success('Asset removed');
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const handleBannerImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingBanner(true);
    try {
      const fd = new FormData();
      fd.append('entityType', bannerPlacement === 'HERO' ? 'BANNER' : 'PROMO');
      fd.append('altText', bannerTitle || 'Banner image');
      fd.append('images', file);
      const { data } = await api.post<ApiResponse<MediaAssetDTO[]>>('/admin/media/upload', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      const uploaded = data.data[0];
      if (uploaded) {
        setBannerImage(uploaded.imageUrl);
        setBannerPublicId(uploaded.cloudinaryPublicId);
        queryClient.invalidateQueries({ queryKey: ['admin-media'] });
        toast.success('Banner image uploaded to Cloudinary');
      }
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setUploadingBanner(false);
      e.target.value = '';
    }
  };

  const createBanner = useMutation({
    mutationFn: async () => {
      if (!bannerImage) throw new Error('Please upload a banner image first');
      return api.post('/admin/banners', {
        title: bannerTitle,
        subtitle: bannerSubtitle || null,
        textColor: bannerTextColor || '#FFFFFF',
        imageUrl: bannerImage,
        imagePublicId: bannerPublicId || null,
        placement: bannerPlacement,
        ctaText: bannerCtaText || null,
        ctaLink: bannerCtaLink || null,
        isActive: true,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-banners'] });
      queryClient.invalidateQueries({ queryKey: ['public-banners'] });
      setBannerTitle('');
      setBannerSubtitle('');
      setBannerTextColor('#FFFFFF');
      setBannerImage('');
      setBannerPublicId(null);
      toast.success('Banner created');
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const updateBannerColor = useMutation({
    mutationFn: async ({ id, textColor }: { id: string; textColor: string }) =>
      api.put(`/admin/banners/${id}`, { textColor }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-banners'] });
      queryClient.invalidateQueries({ queryKey: ['public-banners'] });
      toast.success('Banner font color updated');
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const deleteBanner = useMutation({
    mutationFn: async (id: string) => api.delete(`/admin/banners/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-banners'] });
      queryClient.invalidateQueries({ queryKey: ['public-banners'] });
      toast.success('Banner deleted');
    },
  });

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-slate-900">Media & Banners</h1>
          <p className="text-sm text-slate-500">Upload optimized images to Cloudinary and manage homepage banners.</p>
        </div>
        <label className="cursor-pointer">
          <input type="file" multiple accept="image/jpeg,image/png,image/webp" className="hidden" onChange={handleUpload} />
          <span className="inline-flex items-center gap-2 rounded-md bg-brand-600 text-white px-4 py-2 text-sm font-medium hover:bg-brand-700">
            {uploading ? <Spinner className="h-4 w-4 border-white/40 border-t-white" /> : <Upload className="h-4 w-4" />}
            Upload to Cloudinary
          </span>
        </label>
      </div>

      {/* Homepage Banners */}
      <Card className="p-6 space-y-5">
        <h2 className="font-semibold text-slate-900">Homepage Banners</h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createBanner.mutate();
          }}
          className="grid sm:grid-cols-3 gap-3 pb-4 border-b"
        >
          <Input required placeholder="Banner Title" value={bannerTitle} onChange={(e) => setBannerTitle(e.target.value)} />
          <Input placeholder="Subtitle (optional)" value={bannerSubtitle} onChange={(e) => setBannerSubtitle(e.target.value)} />
          <Select value={bannerPlacement} onChange={(e) => setBannerPlacement(e.target.value as 'HERO' | 'PROMO')}>
            <option value="HERO">Hero Banner</option>
            <option value="PROMO">Promotional Banner</option>
          </Select>
          <div className="sm:col-span-2 flex flex-wrap items-center gap-3">
            <label className="cursor-pointer">
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={handleBannerImageUpload}
                disabled={uploadingBanner}
              />
              <span className="h-10 inline-flex items-center gap-2 px-4 border border-brand-200 bg-brand-50 text-brand-700 text-sm font-medium hover:bg-brand-100">
                {uploadingBanner ? <Spinner className="h-4 w-4" /> : <Upload className="h-4 w-4" />}
                {uploadingBanner ? 'Uploading...' : bannerImage ? 'Replace Banner Image' : 'Upload Banner Image'}
              </span>
            </label>
            {bannerImage && (
              <div className="flex items-center gap-2 border p-1 pr-2.5 bg-slate-50">
                <img src={bannerImage} alt="Banner preview" className="h-10 w-16 object-cover border" />
                <button
                  type="button"
                  onClick={() => { setBannerImage(''); setBannerPublicId(null); }}
                  className="text-xs text-rose-600 hover:underline"
                >
                  Remove
                </button>
              </div>
            )}
          </div>
          <Button type="submit" disabled={createBanner.isPending || uploadingBanner || !bannerImage}>
            <Plus className="h-4 w-4" /> Add Banner
          </Button>
          <Input placeholder="CTA Text" value={bannerCtaText} onChange={(e) => setBannerCtaText(e.target.value)} />
          <Input placeholder="CTA Link (e.g. /products)" value={bannerCtaLink} onChange={(e) => setBannerCtaLink(e.target.value)} />
          <div className="flex items-center gap-2 border border-slate-300 bg-white px-2.5 h-10">
            <label htmlFor="banner-text-color" className="text-xs font-medium text-slate-600 whitespace-nowrap">
              Font Color
            </label>
            <input
              id="banner-text-color"
              type="color"
              value={/^#([0-9a-fA-F]{6})$/.test(bannerTextColor) ? bannerTextColor : '#FFFFFF'}
              onChange={(e) => setBannerTextColor(e.target.value.toUpperCase())}
              className="h-6 w-8 cursor-pointer border border-slate-200 bg-transparent p-0 shrink-0"
              title="Pick banner font color"
            />
            <input
              type="text"
              value={bannerTextColor}
              onChange={(e) => setBannerTextColor(e.target.value)}
              placeholder="#FFFFFF"
              maxLength={7}
              className="w-full min-w-0 font-mono text-xs text-slate-800 focus:outline-none uppercase"
            />
          </div>
          {bannerImage && (bannerTitle || bannerSubtitle) && (
            <div className="sm:col-span-3">
              <p className="text-[11px] font-medium text-slate-500 mb-1.5">Live Text Preview</p>
              <div className="relative h-28 sm:h-36 w-full overflow-hidden border border-slate-200 bg-slate-100">
                <img src={bannerImage} alt="Preview" className="w-full h-full object-cover" />
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-4">
                  {bannerTitle && (
                    <p
                      className="font-display font-bold text-lg sm:text-2xl leading-tight drop-shadow"
                      style={{ color: bannerTextColor || '#FFFFFF' }}
                    >
                      {bannerTitle}
                    </p>
                  )}
                  {bannerSubtitle && (
                    <p
                      className="mt-1 text-xs sm:text-sm drop-shadow"
                      style={{ color: bannerTextColor || '#FFFFFF' }}
                    >
                      {bannerSubtitle}
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}
        </form>

        <div className="grid sm:grid-cols-2 gap-4">
          {banners.map((b) => (
            <div key={b.id} className="rounded-xl border overflow-hidden flex flex-col">
              <div className="relative h-36 w-full bg-slate-100">
                <img src={b.imageUrl} alt={b.title} className="h-full w-full object-cover" />
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-4 pointer-events-none">
                  <p className="font-display font-bold text-base drop-shadow" style={{ color: b.textColor || '#FFFFFF' }}>
                    {b.title}
                  </p>
                  {b.subtitle && (
                    <p className="text-xs mt-0.5 drop-shadow line-clamp-2" style={{ color: b.textColor || '#FFFFFF' }}>
                      {b.subtitle}
                    </p>
                  )}
                </div>
              </div>
              <div className="p-3.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <Badge variant="secondary" className="text-[10px] mb-1">{b.placement}</Badge>
                  <p className="font-semibold text-sm text-slate-900 truncate">{b.title}</p>
                  {b.subtitle && <p className="text-xs text-slate-500 truncate">{b.subtitle}</p>}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <label className="flex items-center gap-1.5 border border-slate-200 px-2 py-1 text-[11px] text-slate-600 cursor-pointer hover:border-slate-400" title="Change font color">
                    <span>Color</span>
                    <input
                      type="color"
                      defaultValue={b.textColor || '#FFFFFF'}
                      onBlur={(e) => {
                        const val = e.target.value.toUpperCase();
                        if (val !== (b.textColor || '#FFFFFF').toUpperCase()) {
                          updateBannerColor.mutate({ id: b.id, textColor: val });
                        }
                      }}
                      className="h-5 w-6 cursor-pointer border-0 bg-transparent p-0"
                    />
                  </label>
                  <Button variant="ghost" size="icon" onClick={() => deleteBanner.mutate(b.id)}>
                    <Trash2 className="h-4 w-4 text-rose-500" />
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* Media Library */}
      <Card className="p-6 space-y-4">
        <Label className="text-base font-semibold text-slate-900">Cloudinary Media Library</Label>
        {loadingAssets ? (
          <div className="flex justify-center py-8"><Spinner /></div>
        ) : assets.length === 0 ? (
          <p className="text-sm text-slate-400 py-8 text-center">No uploaded Cloudinary assets yet.</p>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
            {assets.map((a) => (
              <div key={a.id} className="rounded-lg border p-2 space-y-2">
                <img src={a.imageUrl} alt={a.altText || 'Asset'} className="w-full h-24 object-cover rounded" />
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(a.imageUrl);
                      toast.success('URL copied');
                    }}
                    className="text-[11px] text-brand-600 flex items-center gap-1 hover:underline"
                  >
                    <Copy className="h-3 w-3" /> Copy
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteAsset.mutate(a.id)}
                    className="text-rose-500 hover:text-rose-700"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
