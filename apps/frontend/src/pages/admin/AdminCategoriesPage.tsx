import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Edit2, Trash2, X, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { api, getApiErrorMessage } from '@/lib/api';
import { slugifyClient } from '@/lib/utils';
import type { ApiResponse, CategoryDTO, MediaAssetDTO } from '@hike/shared-types';
import { Button } from '@/components/ui/button';
import { Badge, Card, Input, Label, Select, Spinner, Textarea } from '@/components/ui/primitives';

export function AdminCategoriesPage() {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<CategoryDTO | null>(null);
  const [showForm, setShowForm] = useState(false);

  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [imagePublicId, setImagePublicId] = useState<string | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [parentCategoryId, setParentCategoryId] = useState('');
  const [displayOrder, setDisplayOrder] = useState('0');
  const [isActive, setIsActive] = useState(true);

  const { data: categories = [], isLoading } = useQuery({
    queryKey: ['admin-categories'],
    queryFn: async () => (await api.get<ApiResponse<CategoryDTO[]>>('/admin/categories')).data.data,
  });

  const openCreate = () => {
    setEditing(null);
    setName('');
    setSlug('');
    setDescription('');
    setImageUrl('');
    setImagePublicId(null);
    setParentCategoryId('');
    setDisplayOrder('0');
    setIsActive(true);
    setShowForm(true);
  };

  const openEdit = (cat: CategoryDTO) => {
    setEditing(cat);
    setName(cat.name);
    setSlug(cat.slug);
    setDescription(cat.description || '');
    setImageUrl(cat.imageUrl || '');
    setImagePublicId(cat.imagePublicId || null);
    setParentCategoryId(cat.parentCategoryId || '');
    setDisplayOrder(String(cat.displayOrder));
    setIsActive(cat.isActive);
    setShowForm(true);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImage(true);
    try {
      const fd = new FormData();
      fd.append('entityType', 'CATEGORY');
      fd.append('altText', name || 'Category image');
      fd.append('images', file);
      const { data } = await api.post<ApiResponse<MediaAssetDTO[]>>('/admin/media/upload', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      const uploaded = data.data[0];
      if (uploaded) {
        setImageUrl(uploaded.imageUrl);
        setImagePublicId(uploaded.cloudinaryPublicId);
        toast.success('Image uploaded to Cloudinary');
      }
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setUploadingImage(false);
      e.target.value = '';
    }
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        name,
        slug: slug || slugifyClient(name),
        description: description || null,
        imageUrl: imageUrl || null,
        imagePublicId: imagePublicId || null,
        parentCategoryId: parentCategoryId || null,
        displayOrder: Number(displayOrder || 0),
        isActive,
      };
      return editing
        ? api.put(`/admin/categories/${editing.id}`, payload)
        : api.post('/admin/categories', payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-categories'] });
      toast.success(editing ? 'Category updated' : 'Category created');
      setShowForm(false);
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => api.delete(`/admin/categories/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-categories'] });
      toast.success('Category deleted');
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const nameById = new Map(categories.map((c) => [c.id, c.name]));

  useEffect(() => {
    if (!showForm) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowForm(false);
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [showForm]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-display font-bold text-slate-900">Categories</h1>
          <p className="text-sm text-slate-500">Organize products with nested category hierarchy.</p>
        </div>
        <Button onClick={openCreate}><Plus className="h-4 w-4" /> Add Category</Button>
      </div>

      {showForm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[1px] p-3 sm:p-4"
          onClick={() => setShowForm(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="category-modal-title"
        >
          <Card
            className="w-full max-w-2xl max-h-[90vh] flex flex-col border-slate-300 shadow-card bg-white"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 shrink-0">
              <h2 id="category-modal-title" className="font-display font-bold text-lg text-slate-900">
                {editing ? 'Edit Category' : 'New Category'}
              </h2>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="h-8 w-8 flex items-center justify-center border border-transparent hover:border-slate-200 hover:bg-slate-100 text-slate-500 hover:text-slate-900"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Modal Form */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                saveMutation.mutate();
              }}
              className="flex flex-col flex-1 overflow-hidden"
            >
              <div className="p-5 overflow-y-auto grid sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label>Name *</Label>
                  <Input
                    required
                    autoFocus
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      if (!editing) setSlug(slugifyClient(e.target.value));
                    }}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Slug *</Label>
                  <Input required value={slug} onChange={(e) => setSlug(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label>Parent Category</Label>
                  <Select value={parentCategoryId} onChange={(e) => setParentCategoryId(e.target.value)}>
                    <option value="">None (Top-Level)</option>
                    {categories
                      .filter((c) => c.id !== editing?.id)
                      .map((c) => (
                        <option key={c.id} value={c.id}>{c.name}</option>
                      ))}
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Display Order</Label>
                  <Input type="number" min="0" value={displayOrder} onChange={(e) => setDisplayOrder(e.target.value)} />
                </div>
                <div className="space-y-2 sm:col-span-2">
                  <Label>Category Image (Cloudinary Upload)</Label>
                  <div className="flex flex-wrap items-center gap-3">
                    <label className="cursor-pointer">
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="hidden"
                        onChange={handleImageUpload}
                        disabled={uploadingImage}
                      />
                      <span className="h-10 inline-flex items-center gap-2 px-4 border border-brand-200 bg-brand-50 text-brand-700 text-sm font-medium hover:bg-brand-100">
                        {uploadingImage ? <Spinner className="h-4 w-4" /> : <Upload className="h-4 w-4" />}
                        {uploadingImage ? 'Uploading...' : imageUrl ? 'Replace Image' : 'Upload Image'}
                      </span>
                    </label>
                    {imageUrl && (
                      <div className="flex items-center gap-3 border bg-white p-1.5 pr-3">
                        <img src={imageUrl} alt={name || 'Category preview'} className="h-12 w-12 object-cover border" />
                        <div className="text-xs">
                          <p className="text-emerald-700 font-medium">Uploaded to Cloudinary</p>
                          <button
                            type="button"
                            onClick={() => { setImageUrl(''); setImagePublicId(null); }}
                            className="text-rose-600 hover:underline mt-0.5"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500">
                    Select JPEG, PNG, or WebP. Image uploads to Cloudinary and its URL is saved in PostgreSQL automatically.
                  </p>
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label>Description</Label>
                  <Textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
                </div>
                <div className="sm:col-span-2">
                  <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                    <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} className="border-slate-300 text-brand-600" />
                    Active on storefront
                  </label>
                </div>
              </div>

              {/* Sticky Modal Footer */}
              <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2 shrink-0">
                <Button type="button" variant="outline" onClick={() => setShowForm(false)}>Cancel</Button>
                <Button type="submit" disabled={saveMutation.isPending || uploadingImage}>
                  {saveMutation.isPending ? 'Saving...' : 'Save Category'}
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}

      <Card className="overflow-hidden">
        {isLoading ? (
          <div className="flex justify-center py-12"><Spinner /></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Parent</th>
                  <th className="px-4 py-3 text-center">Products</th>
                  <th className="px-4 py-3 text-center">Order</th>
                  <th className="px-4 py-3 text-center">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {categories.map((cat) => (
                  <tr key={cat.id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <img
                          src={cat.imageUrl || 'https://placehold.co/64x64?text=Cat'}
                          alt={cat.name}
                          className="h-10 w-10 rounded object-cover border bg-slate-100"
                        />
                        <div>
                          <p className="font-semibold text-slate-900">{cat.name}</p>
                          <p className="text-xs text-slate-400">/{cat.slug}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {cat.parentCategoryId ? nameById.get(cat.parentCategoryId) || '—' : 'Top-Level'}
                    </td>
                    <td className="px-4 py-3 text-center font-medium">{cat.productCount ?? 0}</td>
                    <td className="px-4 py-3 text-center text-slate-600">{cat.displayOrder}</td>
                    <td className="px-4 py-3 text-center">
                      <Badge variant={cat.isActive ? 'success' : 'warning'}>
                        {cat.isActive ? 'Active' : 'Inactive'}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button variant="ghost" size="icon" onClick={() => openEdit(cat)}>
                        <Edit2 className="h-4 w-4 text-slate-600" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => {
                          if (confirm(`Delete category "${cat.name}"?`)) deleteMutation.mutate(cat.id);
                        }}
                      >
                        <Trash2 className="h-4 w-4 text-rose-500" />
                      </Button>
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
