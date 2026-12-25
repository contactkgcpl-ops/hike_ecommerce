import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Edit2, Trash2, X, Upload, Award } from 'lucide-react';
import { toast } from 'sonner';
import { api, getApiErrorMessage } from '@/lib/api';
import { slugifyClient } from '@/lib/utils';
import type { ApiResponse, BrandDTO, MediaAssetDTO } from '@hike/shared-types';
import { Button } from '@/components/ui/button';
import { Badge, Card, Input, Label, Spinner, Textarea } from '@/components/ui/primitives';

export function AdminBrandsPage() {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<BrandDTO | null>(null);
  const [showForm, setShowForm] = useState(false);

  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [logoPublicId, setLogoPublicId] = useState<string | null>(null);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [displayOrder, setDisplayOrder] = useState('0');
  const [isActive, setIsActive] = useState(true);

  const { data: brands = [], isLoading } = useQuery({
    queryKey: ['admin-brands'],
    queryFn: async () => (await api.get<ApiResponse<BrandDTO[]>>('/admin/brands')).data.data,
  });

  const openCreate = () => {
    setEditing(null);
    setName('');
    setSlug('');
    setDescription('');
    setLogoUrl('');
    setLogoPublicId(null);
    setDisplayOrder('0');
    setIsActive(true);
    setShowForm(true);
  };

  const openEdit = (brand: BrandDTO) => {
    setEditing(brand);
    setName(brand.name);
    setSlug(brand.slug);
    setDescription(brand.description || '');
    setLogoUrl(brand.logoUrl || '');
    setLogoPublicId(brand.logoPublicId || null);
    setDisplayOrder(String(brand.displayOrder));
    setIsActive(brand.isActive);
    setShowForm(true);
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingLogo(true);
    try {
      const fd = new FormData();
      fd.append('entityType', 'LOGO');
      fd.append('altText', name || 'Brand logo');
      fd.append('images', file);
      const { data } = await api.post<ApiResponse<MediaAssetDTO[]>>('/admin/media/upload', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      const uploaded = data.data[0];
      if (uploaded) {
        setLogoUrl(uploaded.imageUrl);
        setLogoPublicId(uploaded.cloudinaryPublicId);
        toast.success('Brand logo uploaded to Cloudinary');
      }
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setUploadingLogo(false);
      e.target.value = '';
    }
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        name,
        slug: slug || slugifyClient(name),
        description: description || null,
        logoUrl: logoUrl || null,
        logoPublicId: logoPublicId || null,
        displayOrder: Number(displayOrder || 0),
        isActive,
      };
      return editing
        ? api.put(`/admin/brands/${editing.id}`, payload)
        : api.post('/admin/brands', payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-brands'] });
      queryClient.invalidateQueries({ queryKey: ['public-brands'] });
      toast.success(editing ? 'Brand updated' : 'Brand created');
      setShowForm(false);
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => api.delete(`/admin/brands/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-brands'] });
      queryClient.invalidateQueries({ queryKey: ['public-brands'] });
      toast.success('Brand deleted');
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  useEffect(() => {
    if (!showForm) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowForm(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showForm]);

  return (
    <div className="space-y-6 w-full">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-slate-900">Brands</h1>
          <p className="text-sm text-slate-500">Manage partner brands, upload brand logos, and link them to products.</p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" /> Add Brand
        </Button>
      </div>

      {/* Centered Add/Edit Brand Popup Modal */}
      {showForm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => setShowForm(false)}
        >
          <div
            className="w-full max-w-xl bg-white border border-slate-200 shadow-2xl max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50">
              <h2 className="font-semibold text-base text-slate-900">
                {editing ? 'Edit Brand' : 'Add New Brand'}
              </h2>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="p-1 text-slate-500 hover:text-slate-900 hover:bg-slate-200"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                saveMutation.mutate();
              }}
              className="p-6 space-y-4"
            >
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label>Brand Name *</Label>
                  <Input
                    required
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      if (!editing) setSlug(slugifyClient(e.target.value));
                    }}
                    placeholder="e.g. Nestle"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Slug *</Label>
                  <Input
                    required
                    value={slug}
                    onChange={(e) => setSlug(e.target.value)}
                    placeholder="e.g. nestle"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label>Brand Logo (Cloudinary)</Label>
                <div className="flex flex-wrap items-center gap-3">
                  <label className="cursor-pointer">
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={handleLogoUpload}
                      disabled={uploadingLogo}
                    />
                    <span className="h-10 inline-flex items-center gap-2 px-4 border border-brand-200 bg-brand-50 text-brand-700 text-sm font-medium hover:bg-brand-100">
                      {uploadingLogo ? <Spinner className="h-4 w-4" /> : <Upload className="h-4 w-4" />}
                      {uploadingLogo ? 'Uploading...' : logoUrl ? 'Replace Logo' : 'Upload Logo'}
                    </span>
                  </label>
                  {logoUrl && (
                    <div className="flex items-center gap-2 border p-1 pr-2.5 bg-white">
                      <img src={logoUrl} alt="Logo preview" className="h-10 w-20 object-contain" />
                      <button
                        type="button"
                        onClick={() => { setLogoUrl(''); setLogoPublicId(null); }}
                        className="text-xs text-rose-600 hover:underline"
                      >
                        Remove
                      </button>
                    </div>
                  )}
                </div>
                <p className="text-[11px] text-slate-400">PNG / WebP with transparent or white background works best.</p>
              </div>

              <div className="grid sm:grid-cols-2 gap-4 items-end">
                <div className="space-y-1.5">
                  <Label>Display Order</Label>
                  <Input
                    type="number"
                    min="0"
                    value={displayOrder}
                    onChange={(e) => setDisplayOrder(e.target.value)}
                  />
                </div>
                <label className="flex items-center gap-2 h-10 text-sm text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    className="h-4 w-4 accent-brand-700"
                  />
                  Active (Visible on Storefront)
                </label>
              </div>

              <div className="space-y-1.5">
                <Label>Description (Optional)</Label>
                <Textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Short brand description..."
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <Button type="button" variant="outline" onClick={() => setShowForm(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={saveMutation.isPending || uploadingLogo}>
                  {saveMutation.isPending ? 'Saving...' : editing ? 'Update Brand' : 'Create Brand'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Brands Table */}
      <Card className="overflow-hidden">
        {isLoading ? (
          <div className="flex justify-center py-16"><Spinner /></div>
        ) : brands.length === 0 ? (
          <div className="py-16 text-center space-y-2">
            <Award className="h-10 w-10 text-slate-300 mx-auto" />
            <p className="text-sm font-medium text-slate-700">No brands added yet</p>
            <p className="text-xs text-slate-500">Click &ldquo;Add Brand&rdquo; to upload your first brand logo.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Logo</th>
                  <th className="px-4 py-3">Brand Name</th>
                  <th className="px-4 py-3">Slug</th>
                  <th className="px-4 py-3 text-center">Products</th>
                  <th className="px-4 py-3 text-center">Order</th>
                  <th className="px-4 py-3 text-center">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {brands.map((brand) => (
                  <tr key={brand.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="h-11 w-20 bg-white border border-slate-200 flex items-center justify-center p-1">
                        {brand.logoUrl ? (
                          <img src={brand.logoUrl} alt={brand.name} className="max-h-full max-w-full object-contain" />
                        ) : (
                          <span className="text-[10px] text-slate-400">No Logo</span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-900">{brand.name}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-500">{brand.slug}</td>
                    <td className="px-4 py-3 text-center text-slate-700">{brand.productCount ?? 0}</td>
                    <td className="px-4 py-3 text-center text-slate-600">{brand.displayOrder}</td>
                    <td className="px-4 py-3 text-center">
                      <Badge variant={brand.isActive ? 'success' : 'secondary'}>
                        {brand.isActive ? 'Active' : 'Inactive'}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <Button variant="ghost" size="icon" onClick={() => openEdit(brand)} title="Edit brand">
                          <Edit2 className="h-4 w-4 text-slate-600" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => {
                            if (window.confirm(`Delete brand "${brand.name}"? Products using this brand will be unlinked.`)) {
                              deleteMutation.mutate(brand.id);
                            }
                          }}
                          title="Delete brand"
                        >
                          <Trash2 className="h-4 w-4 text-rose-500" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
