import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Upload, Star, ArrowUp, ArrowDown, Trash2, Plus, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { api, getApiErrorMessage } from '@/lib/api';
import { slugifyClient } from '@/lib/utils';
import type { ApiResponse, BrandDTO, CategoryDTO, MediaAssetDTO, ProductDTO } from '@hike/shared-types';
import { Button } from '@/components/ui/button';
import { Card, Input, Label, Select, Spinner, Textarea } from '@/components/ui/primitives';

interface ImageItem {
  cloudinaryPublicId: string;
  imageUrl: string;
  altText: string;
  displayOrder: number;
  isPrimary: boolean;
}

interface SpecItem {
  label: string;
  value: string;
  displayOrder: number;
}

const UNIT_OPTIONS = [
  'piece',
  'kg',
  'gram',
  'pack',
  'box',
  'litre',
  'ml',
  'dozen',
  'bag',
  'bottle',
  'jar',
  'pouch',
] as const;

export function AdminProductFormPage() {
  const { id } = useParams<{ id: string }>();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const [sku, setSku] = useState('');
  const [skuTouched, setSkuTouched] = useState(false);
  const [categoryId, setCategoryId] = useState('');
  const [brandId, setBrandId] = useState('');
  const [shortDescription, setShortDescription] = useState('');
  const [fullDescription, setFullDescription] = useState('');
  const [price, setPrice] = useState('');
  const [discountPrice, setDiscountPrice] = useState('');
  const [costPrice, setCostPrice] = useState('');
  const [stockQuantity, setStockQuantity] = useState('0');
  const [unit, setUnit] = useState('piece');
  const [moq, setMoq] = useState('1');
  const [manageStock, setManageStock] = useState(true);
  const [status, setStatus] = useState<'DRAFT' | 'ACTIVE' | 'INACTIVE' | 'ARCHIVED'>('ACTIVE');
  const [isFeatured, setIsFeatured] = useState(false);
  const [isPopular, setIsPopular] = useState(false);
  const [seoTitle, setSeoTitle] = useState('');
  const [seoDescription, setSeoDescription] = useState('');
  const [images, setImages] = useState<ImageItem[]>([]);
  const [specs, setSpecs] = useState<SpecItem[]>([]);
  const [uploading, setUploading] = useState(false);

  const { data: categories = [] } = useQuery({
    queryKey: ['admin-categories'],
    queryFn: async () => (await api.get<ApiResponse<CategoryDTO[]>>('/admin/categories')).data.data,
  });

  const { data: brands = [] } = useQuery({
    queryKey: ['admin-brands'],
    queryFn: async () => (await api.get<ApiResponse<BrandDTO[]>>('/admin/brands')).data.data,
  });

  const { data: existing, isLoading } = useQuery({
    queryKey: ['admin-product', id],
    enabled: isEdit,
    queryFn: async () => (await api.get<ApiResponse<ProductDTO>>(`/admin/products/${id}`)).data.data,
  });

  const { data: nextSkuData, refetch: refetchNextSku, isFetching: isFetchingSku } = useQuery({
    queryKey: ['admin-next-sku'],
    enabled: !isEdit,
    staleTime: 0,
    queryFn: async () => (await api.get<ApiResponse<{ sku: string }>>('/admin/products/next-sku')).data.data.sku,
  });

  useEffect(() => {
    if (!isEdit && !skuTouched && nextSkuData) {
      setSku(nextSkuData);
    }
  }, [isEdit, skuTouched, nextSkuData]);

  useEffect(() => {
    if (existing) {
      setName(existing.name);
      setSlug(existing.slug);
      setSlugTouched(true);
      setSku(existing.sku);
      setSkuTouched(true);
      setCategoryId(existing.categoryId);
      setBrandId(existing.brandId || '');
      setShortDescription(existing.shortDescription || '');
      setFullDescription(existing.fullDescription || '');
      setPrice(String(existing.price));
      setDiscountPrice(existing.discountPrice != null ? String(existing.discountPrice) : '');
      setCostPrice(existing.costPrice != null ? String(existing.costPrice) : '');
      setStockQuantity(String(existing.stockQuantity));
      setUnit(existing.unit || 'piece');
      setMoq(String(existing.moq || 1));
      setManageStock(existing.manageStock);
      setStatus(existing.status);
      setIsFeatured(existing.isFeatured);
      setIsPopular(existing.isPopular);
      setSeoTitle(existing.seoTitle || '');
      setSeoDescription(existing.seoDescription || '');
      setImages(
        existing.images.map((i, idx) => ({
          cloudinaryPublicId: i.cloudinaryPublicId,
          imageUrl: i.imageUrl,
          altText: i.altText || existing.name,
          displayOrder: idx,
          isPrimary: i.isPrimary,
        })),
      );
      setSpecs(existing.specifications.map((s, idx) => ({ label: s.label, value: s.value, displayOrder: idx })));
    }
  }, [existing]);

  const handleNameChange = (val: string) => {
    setName(val);
    if (!slugTouched) setSlug(slugifyClient(val));
  };

  const handleRegenerateSku = async () => {
    setSkuTouched(false);
    const { data } = await refetchNextSku();
    if (data) setSku(data);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('entityType', 'PRODUCT');
      Array.from(files).forEach((f) => formData.append('images', f));

      const { data } = await api.post<ApiResponse<MediaAssetDTO[]>>('/admin/media/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      setImages((prev) => {
        const next = [
          ...prev,
          ...data.data.map((a, idx) => ({
            cloudinaryPublicId: a.cloudinaryPublicId,
            imageUrl: a.imageUrl,
            altText: a.altText || name || 'Product image',
            displayOrder: prev.length + idx,
            isPrimary: prev.length === 0 && idx === 0,
          })),
        ];
        return next;
      });
      toast.success(`${data.data.length} image(s) uploaded to Cloudinary`);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const moveImage = (index: number, dir: -1 | 1) => {
    setImages((prev) => {
      const target = index + dir;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      [copy[index], copy[target]] = [copy[target], copy[index]];
      return copy.map((item, idx) => ({ ...item, displayOrder: idx }));
    });
  };

  const setPrimaryImage = (index: number) => {
    setImages((prev) => prev.map((img, idx) => ({ ...img, isPrimary: idx === index })));
  };

  const removeImage = (index: number) => {
    setImages((prev) => {
      const filtered = prev.filter((_, idx) => idx !== index).map((img, idx) => ({ ...img, displayOrder: idx }));
      if (filtered.length > 0 && !filtered.some((i) => i.isPrimary)) filtered[0].isPrimary = true;
      return filtered;
    });
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        name,
        slug: slug || slugifyClient(name),
        sku,
        categoryId,
        brandId: brandId || null,
        shortDescription: shortDescription || null,
        fullDescription: fullDescription || null,
        price: Number(price),
        discountPrice: discountPrice ? Number(discountPrice) : null,
        costPrice: costPrice ? Number(costPrice) : null,
        stockQuantity: Number(stockQuantity || 0),
        unit: unit || 'piece',
        moq: Math.max(1, Number(moq || 1)),
        manageStock,
        status,
        isActive: status === 'ACTIVE',
        isFeatured,
        isPopular,
        seoTitle: seoTitle || null,
        seoDescription: seoDescription || null,
        images: images.map((img, idx) => ({ ...img, displayOrder: idx })),
        specifications: specs
          .filter((s) => s.label.trim() && s.value.trim())
          .map((s, idx) => ({ ...s, displayOrder: idx })),
      };
      if (isEdit) {
        return api.put(`/admin/products/${id}`, payload);
      }
      return api.post('/admin/products', payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-products'] });
      queryClient.invalidateQueries({ queryKey: ['admin-next-sku'] });
      toast.success(isEdit ? 'Product updated successfully' : 'Product created successfully');
      navigate('/admin/products');
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  if (isEdit && isLoading) {
    return <div className="flex justify-center py-24"><Spinner /></div>;
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        saveMutation.mutate();
      }}
      className="space-y-6 w-full"
    >
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link to="/admin/products">
            <Button type="button" variant="outline" size="icon"><ArrowLeft className="h-4 w-4" /></Button>
          </Link>
          <div>
            <h1 className="text-2xl font-display font-bold text-slate-900">
              {isEdit ? 'Edit Product' : 'Add New Product'}
            </h1>
            <p className="text-xs text-slate-500">Complete product details, pricing, specifications, and images.</p>
          </div>
        </div>
        <Button type="submit" size="lg" disabled={saveMutation.isPending}>
          {saveMutation.isPending ? 'Saving...' : isEdit ? 'Update Product' : 'Create Product'}
        </Button>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <Card className="p-6 space-y-4">
            <h2 className="font-semibold text-slate-900">Basic Information</h2>
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Product Name *</Label>
                <Input required value={name} onChange={(e) => handleNameChange(e.target.value)} placeholder="Organic Turmeric Powder" />
              </div>
              <div className="space-y-1.5">
                <Label>SEO Slug *</Label>
                <Input
                  required
                  value={slug}
                  onChange={(e) => { setSlug(e.target.value); setSlugTouched(true); }}
                  placeholder="organic-turmeric-powder"
                />
              </div>
              <div className="space-y-1.5">
                <Label>SKU (Auto-generated)</Label>
                <div className="flex gap-1.5">
                  <Input
                    value={sku}
                    onChange={(e) => { setSku(e.target.value.toUpperCase()); setSkuTouched(true); }}
                    placeholder="HK-00001 (auto-generated if blank)"
                    className="font-mono"
                  />
                  {!isEdit && (
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      title="Fetch next sequential SKU"
                      disabled={isFetchingSku}
                      onClick={handleRegenerateSku}
                      className="shrink-0"
                    >
                      <RefreshCw className={`h-4 w-4 ${isFetchingSku ? 'animate-spin' : ''}`} />
                    </Button>
                  )}
                </div>
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Short Description</Label>
                <Input value={shortDescription} onChange={(e) => setShortDescription(e.target.value)} placeholder="Concise summary shown on product cards" />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Full Description</Label>
                <Textarea rows={4} value={fullDescription} onChange={(e) => setFullDescription(e.target.value)} />
              </div>
            </div>
          </Card>

          {/* Product Images */}
          <Card className="p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-semibold text-slate-900">Product Images (Cloudinary)</h2>
              <label className="cursor-pointer">
                <input type="file" multiple accept="image/jpeg,image/png,image/webp" className="hidden" onChange={handleImageUpload} />
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-brand-200 bg-brand-50 text-brand-700 text-xs font-medium hover:bg-brand-100">
                  {uploading ? <Spinner className="h-3.5 w-3.5" /> : <Upload className="h-3.5 w-3.5" />}
                  {uploading ? 'Uploading...' : 'Upload Images'}
                </span>
              </label>
            </div>

            {images.length === 0 ? (
              <div className="border border-dashed rounded-lg py-8 text-center text-xs text-slate-400">
                Upload JPEG, PNG, or WebP images (validated server-side and optimized on Cloudinary).
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {images.map((img, idx) => (
                  <div
                    key={`${img.cloudinaryPublicId}-${idx}`}
                    className={`rounded-lg border p-2 space-y-2 ${img.isPrimary ? 'border-brand-500 ring-1 ring-brand-500/30 bg-brand-50/30' : 'border-slate-200'}`}
                  >
                    <img src={img.imageUrl} alt={img.altText} className="w-full h-28 object-cover rounded" />
                    <div className="flex items-center justify-between gap-1">
                      <button
                        type="button"
                        onClick={() => setPrimaryImage(idx)}
                        className={`text-[11px] flex items-center gap-1 font-medium ${img.isPrimary ? 'text-brand-700' : 'text-slate-500 hover:text-brand-600'}`}
                      >
                        <Star className={`h-3 w-3 ${img.isPrimary ? 'fill-brand-600' : ''}`} />
                        {img.isPrimary ? 'Primary' : 'Set Primary'}
                      </button>
                      <div className="flex items-center gap-0.5">
                        <button type="button" onClick={() => moveImage(idx, -1)} className="p-1 text-slate-400 hover:text-slate-700"><ArrowUp className="h-3 w-3" /></button>
                        <button type="button" onClick={() => moveImage(idx, 1)} className="p-1 text-slate-400 hover:text-slate-700"><ArrowDown className="h-3 w-3" /></button>
                        <button type="button" onClick={() => removeImage(idx)} className="p-1 text-rose-500 hover:text-rose-700"><Trash2 className="h-3 w-3" /></button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* Specifications */}
          <Card className="p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-slate-900">Specifications</h2>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setSpecs((prev) => [...prev, { label: '', value: '', displayOrder: prev.length }])}
              >
                <Plus className="h-3.5 w-3.5" /> Add Row
              </Button>
            </div>
            {specs.map((spec, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                <Input
                  className="col-span-5"
                  placeholder="Label (e.g. Net Weight)"
                  value={spec.label}
                  onChange={(e) =>
                    setSpecs((prev) => prev.map((s, i) => (i === idx ? { ...s, label: e.target.value } : s)))
                  }
                />
                <Input
                  className="col-span-6"
                  placeholder="Value (e.g. 500 g)"
                  value={spec.value}
                  onChange={(e) =>
                    setSpecs((prev) => prev.map((s, i) => (i === idx ? { ...s, value: e.target.value } : s)))
                  }
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="col-span-1 text-rose-500"
                  onClick={() => setSpecs((prev) => prev.filter((_, i) => i !== idx))}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </Card>
        </div>

        {/* Side Column */}
        <div className="space-y-6">
          <Card className="p-6 space-y-4">
            <h2 className="font-semibold text-slate-900">Organization & Status</h2>
            <div className="space-y-1.5">
              <Label>Category *</Label>
              <Select required value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
                <option value="">Select category...</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Brand (Optional)</Label>
              <Select value={brandId} onChange={(e) => setBrandId(e.target.value)}>
                <option value="">No Brand</option>
                {brands.map((b) => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Product Status</Label>
              <Select value={status} onChange={(e) => setStatus(e.target.value as typeof status)}>
                <option value="ACTIVE">Active (Visible)</option>
                <option value="DRAFT">Draft</option>
                <option value="INACTIVE">Inactive (Hidden)</option>
                <option value="ARCHIVED">Archived</option>
              </Select>
            </div>
            <div className="space-y-2 pt-2">
              <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                <input type="checkbox" checked={isFeatured} onChange={(e) => setIsFeatured(e.target.checked)} className="rounded border-slate-300 text-brand-600" />
                Featured Product
              </label>
              <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                <input type="checkbox" checked={isPopular} onChange={(e) => setIsPopular(e.target.checked)} className="rounded border-slate-300 text-brand-600" />
                Popular Product
              </label>
            </div>
          </Card>

          <Card className="p-6 space-y-4">
            <h2 className="font-semibold text-slate-900">Pricing & Inventory</h2>
            <div className="space-y-1.5">
              <Label>Regular Price *</Label>
              <Input type="number" step="0.01" min="0.01" required value={price} onChange={(e) => setPrice(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Discount Price (Optional)</Label>
              <Input type="number" step="0.01" min="0" value={discountPrice} onChange={(e) => setDiscountPrice(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Cost Price (Admin Only)</Label>
              <Input type="number" step="0.01" min="0" value={costPrice} onChange={(e) => setCostPrice(e.target.value)} />
            </div>
            <div className="space-y-3 pt-2 border-t">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Unit</Label>
                  <Select value={unit} onChange={(e) => setUnit(e.target.value)}>
                    {UNIT_OPTIONS.map((u) => (
                      <option key={u} value={u}>
                        {u.charAt(0).toUpperCase() + u.slice(1)}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>MOQ (Min Qty)</Label>
                  <Input
                    type="number"
                    min="1"
                    required
                    value={moq}
                    onChange={(e) => setMoq(e.target.value)}
                  />
                </div>
              </div>
              <p className="text-[11px] text-slate-500">
                Customers must order at least <strong>{Math.max(1, Number(moq || 1))} {unit}</strong>.
              </p>

              <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer pt-1">
                <input type="checkbox" checked={manageStock} onChange={(e) => setManageStock(e.target.checked)} className="rounded border-slate-300 text-brand-600" />
                Track Stock Quantity
              </label>
              {manageStock && (
                <div className="space-y-1.5">
                  <Label>Stock Quantity ({unit})</Label>
                  <Input type="number" min="0" value={stockQuantity} onChange={(e) => setStockQuantity(e.target.value)} />
                </div>
              )}
            </div>
          </Card>

          <Card className="p-6 space-y-4">
            <h2 className="font-semibold text-slate-900">SEO Metadata</h2>
            <div className="space-y-1.5">
              <Label>SEO Title</Label>
              <Input value={seoTitle} onChange={(e) => setSeoTitle(e.target.value)} placeholder="Meta title" />
            </div>
            <div className="space-y-1.5">
              <Label>SEO Description</Label>
              <Textarea rows={3} value={seoDescription} onChange={(e) => setSeoDescription(e.target.value)} placeholder="Meta description" />
            </div>
          </Card>
        </div>
      </div>
    </form>
  );
}
