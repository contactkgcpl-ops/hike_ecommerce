import { PrismaClient, ProductStatus, BannerPlacement, OrderStatus, NotificationChannel, NotificationStatus } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const PERMISSIONS = [
  { code: 'dashboard:read', module: 'dashboard', description: 'View dashboard stats and charts' },
  { code: 'products:read', module: 'products', description: 'View products in admin' },
  { code: 'products:write', module: 'products', description: 'Create, update, archive products' },
  { code: 'categories:read', module: 'categories', description: 'View categories' },
  { code: 'categories:write', module: 'categories', description: 'Create, update, delete categories' },
  { code: 'orders:read', module: 'orders', description: 'View orders' },
  { code: 'orders:write', module: 'orders', description: 'Update order status and notes' },
  { code: 'customers:read', module: 'customers', description: 'View customer records' },
  { code: 'media:write', module: 'media', description: 'Upload and manage media assets' },
  { code: 'settings:read', module: 'settings', description: 'View site settings' },
  { code: 'settings:write', module: 'settings', description: 'Modify site settings' },
  { code: 'users:manage', module: 'users', description: 'Manage admin users and roles' },
  { code: 'notifications:read', module: 'notifications', description: 'View notification logs' },
  { code: 'activity:read', module: 'activity', description: 'View admin activity logs' },
];

const DEFAULT_SETTINGS = [
  { key: 'storeName', value: 'Hike Essentials', isPublic: true, description: 'Public store display name' },
  { key: 'storeTagline', value: 'Curated Pantry, Spices & Everyday Essentials', isPublic: true, description: 'Store subtitle' },
  { key: 'logoUrl', value: '', isPublic: true, description: 'Store logo URL (Cloudinary)' },
  { key: 'contactPhone', value: '+91 90239 79663', isPublic: true, description: 'Public contact phone' },
  { key: 'contactEmail', value: 'hifefnb@gmail.com', isPublic: true, description: 'Public contact email' },
  { key: 'whatsappNumber', value: process.env.ADMIN_WHATSAPP_NUMBER || '919023979663', isPublic: true, description: 'WhatsApp Click-to-Chat number (digits only)' },
  { key: 'adminNotificationEmail', value: process.env.ADMIN_NOTIFICATION_EMAIL || 'hifefnb@gmail.com', isPublic: false, description: 'Recipient email for new order notifications' },
  { key: 'address', value: '42 Commerce Park, MG Road, Bengaluru, Karnataka 560001', isPublic: true, description: 'Store business address' },
  { key: 'businessHours', value: 'Mon - Sat: 9:30 AM – 7:00 PM IST', isPublic: true, description: 'Operating hours' },
  { key: 'currencySymbol', value: '₹', isPublic: true, description: 'Currency symbol' },
  { key: 'currencyCode', value: 'INR', isPublic: true, description: 'ISO currency code' },
  { key: 'shippingCharge', value: 0, isPublic: true, description: 'Flat shipping charge (0 for free / confirmed via WhatsApp)' },
  { key: 'freeShippingThreshold', value: 1500, isPublic: true, description: 'Order subtotal above which shipping is free' },
  { key: 'notificationMethod', value: process.env.DEFAULT_NOTIFICATION_METHOD || 'BOTH', isPublic: true, description: 'Preferred order notification method: WHATSAPP | EMAIL | BOTH' },
  { key: 'aboutTitle', value: 'Quality You Can Trust, Ordered Simply', isPublic: true, description: 'About section heading' },
  {
    key: 'aboutContent',
    value:
      'We partner directly with trusted farms and makers to deliver thoughtfully sourced everyday products. Browse our catalog, place your order in seconds without online payment hassle, and confirm directly with our team over WhatsApp or Email.',
    isPublic: true,
    description: 'About section body text',
  },
  { key: 'socialLinks', value: { instagram: '', facebook: '', linkedin: '' }, isPublic: true, description: 'Social media profile URLs' },
  { key: 'seoDefaultTitle', value: 'Hike Essentials — Modern Product Catalog', isPublic: true, description: 'Default HTML meta title' },
  { key: 'seoDefaultDescription', value: 'Browse our curated product catalog and place orders directly via WhatsApp or Email.', isPublic: true, description: 'Default HTML meta description' },
];

async function main() {
  console.log('Seeding Hike Ecommerce database...');

  // 1. Seed Permissions
  for (const perm of PERMISSIONS) {
    await prisma.permission.upsert({
      where: { code: perm.code },
      update: { description: perm.description, module: perm.module },
      create: perm,
    });
  }
  const allPermissions = await prisma.permission.findMany();

  // 2. Seed Roles
  const roleDefs = [
    { name: 'SUPER_ADMIN', description: 'Full unrestricted system access', isSystem: true },
    { name: 'ADMIN', description: 'Store administrator access', isSystem: true },
    { name: 'MANAGER', description: 'Catalog and order manager', isSystem: true },
    { name: 'SUPPLIER', description: 'Future multi-vendor supplier account', isSystem: true },
    { name: 'CUSTOMER', description: 'Future registered customer account', isSystem: true },
  ];

  const roles: Record<string, { id: string }> = {};
  for (const def of roleDefs) {
    roles[def.name] = await prisma.role.upsert({
      where: { name: def.name },
      update: { description: def.description },
      create: def,
    });
  }

  // Assign all permissions to SUPER_ADMIN & ADMIN
  for (const perm of allPermissions) {
    await prisma.rolePermission.upsert({
      where: { roleId_permissionId: { roleId: roles.SUPER_ADMIN.id, permissionId: perm.id } },
      update: {},
      create: { roleId: roles.SUPER_ADMIN.id, permissionId: perm.id },
    });
    if (perm.code !== 'users:manage') {
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: roles.ADMIN.id, permissionId: perm.id } },
        update: {},
        create: { roleId: roles.ADMIN.id, permissionId: perm.id },
      });
    }
    if (['dashboard:read', 'products:read', 'products:write', 'categories:read', 'orders:read', 'orders:write', 'customers:read'].includes(perm.code)) {
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: roles.MANAGER.id, permissionId: perm.id } },
        update: {},
        create: { roleId: roles.MANAGER.id, permissionId: perm.id },
      });
    }
  }

  // 3. Seed Initial Admin User (from env vars — never hardcoded production secrets)
  const adminEmail = (process.env.SEED_ADMIN_EMAIL || 'admin@example.com').toLowerCase();
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || 'ChangeMe@123456';
  const adminName = process.env.SEED_ADMIN_NAME || 'Store Administrator';
  const rounds = Number(process.env.BCRYPT_ROUNDS || 12);

  const existingAdmin = await prisma.user.findUnique({ where: { email: adminEmail } });
  let adminUser = existingAdmin;
  if (!adminUser) {
    const passwordHash = await bcrypt.hash(adminPassword, rounds);
    adminUser = await prisma.user.create({
      data: {
        email: adminEmail,
        name: adminName,
        passwordHash,
        isActive: true,
      },
    });
    console.log(`Created initial admin user: ${adminEmail}`);
  } else {
    console.log(`Admin user already exists: ${adminEmail}`);
  }

  await prisma.userRole.upsert({
    where: { userId_roleId: { userId: adminUser.id, roleId: roles.SUPER_ADMIN.id } },
    update: {},
    create: { userId: adminUser.id, roleId: roles.SUPER_ADMIN.id },
  });

  // 4. Seed Default Site Settings
  for (const setting of DEFAULT_SETTINGS) {
    await prisma.siteSetting.upsert({
      where: { key: setting.key },
      update: {},
      create: {
        key: setting.key,
        value: setting.value,
        isPublic: setting.isPublic,
        description: setting.description,
      },
    });
  }

  // 5. Seed Development Catalog Data (only if no categories exist yet)
  const existingCategoryCount = await prisma.category.count();
  if (existingCategoryCount === 0 && process.env.NODE_ENV !== 'production') {
    console.log('Seeding development catalog categories, products, banners, and sample orders...');

    const foodParent = await prisma.category.create({
      data: {
        name: 'Food Products',
        slug: 'food-products',
        description: 'Pure, farm-sourced pantry staples and wholesome culinary essentials.',
        imageUrl: 'https://images.unsplash.com/photo-1596040033229-a9821ebd058d?auto=format&fit=crop&w=900&q=80',
        displayOrder: 1,
        isActive: true,
      },
    });

    const spices = await prisma.category.create({
      data: {
        name: 'Organic Spices',
        slug: 'organic-spices',
        description: 'Single-origin whole and freshly ground spices with vibrant aroma.',
        imageUrl: 'https://images.unsplash.com/photo-1532336414038-cf19250c5757?auto=format&fit=crop&w=900&q=80',
        parentCategoryId: foodParent.id,
        displayOrder: 2,
        isActive: true,
      },
    });

    const seasonings = await prisma.category.create({
      data: {
        name: 'Artisan Blends',
        slug: 'artisan-blends',
        description: 'Small-batch spice blends crafted for effortless everyday cooking.',
        imageUrl: 'https://images.unsplash.com/photo-1506368249639-73a05d6f6488?auto=format&fit=crop&w=900&q=80',
        parentCategoryId: foodParent.id,
        displayOrder: 3,
        isActive: true,
      },
    });

    const oils = await prisma.category.create({
      data: {
        name: 'Cold-Pressed Oils',
        slug: 'cold-pressed-oils',
        description: 'Unrefined wood-pressed oils retaining natural nutrients and flavor.',
        imageUrl: 'https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?auto=format&fit=crop&w=900&q=80',
        displayOrder: 4,
        isActive: true,
      },
    });

    const snacks = await prisma.category.create({
      data: {
        name: 'Healthy Snacks',
        slug: 'healthy-snacks',
        description: 'Roasted nuts, seeds, and nutrient-dense dry fruits for daily energy.',
        imageUrl: 'https://images.unsplash.com/photo-1599599810769-bcde5a160d32?auto=format&fit=crop&w=900&q=80',
        displayOrder: 5,
        isActive: true,
      },
    });

    const productsData = [
      {
        name: 'Organic Turmeric Powder',
        slug: 'organic-turmeric-powder',
        sku: 'SP-TUR-500',
        categoryId: spices.id,
        shortDescription: 'High-curcumin Lakadong turmeric finely stone-ground for rich color and earthiness.',
        fullDescription:
          'Sourced directly from small organic farms in Meghalaya, our Lakadong turmeric boasts naturally high curcumin content. Sun-dried and slow-ground in small batches to lock in essential oils, deep golden color, and warm peppery notes without fillers or artificial dyes.',
        price: 420.0,
        discountPrice: 360.0,
        costPrice: 210.0,
        stockQuantity: 120,
        isFeatured: true,
        isPopular: true,
        image: 'https://images.unsplash.com/photo-1615485500704-8e990f9900f7?auto=format&fit=crop&w=1000&q=80',
        specs: [
          { label: 'Net Weight', value: '500 g' },
          { label: 'Origin', value: 'Meghalaya, India' },
          { label: 'Curcumin Content', value: '6.5% - 7.5%' },
          { label: 'Shelf Life', value: '12 Months' },
        ],
      },
      {
        name: 'Kashmiri Red Chilli Powder',
        slug: 'kashmiri-red-chilli-powder',
        sku: 'SP-KRC-500',
        categoryId: spices.id,
        shortDescription: 'Mild heat with luminous crimson color ideal for curries, marinades, and gravies.',
        fullDescription:
          'Handpicked Kashmiri red chillies de-seeded and gently dried for a vivid ruby hue and gentle fruity warmth. Adds restaurant-grade color to every dish without overwhelming spice levels.',
        price: 480.0,
        discountPrice: 430.0,
        costPrice: 260.0,
        stockQuantity: 85,
        isFeatured: true,
        isPopular: true,
        image: 'https://images.unsplash.com/photo-1588252303782-cb80119abd6d?auto=format&fit=crop&w=1000&q=80',
        specs: [
          { label: 'Net Weight', value: '500 g' },
          { label: 'Heat Level', value: 'Mild' },
          { label: 'Packaging', value: 'Resealable Kraft Pouch' },
          { label: 'Preservatives', value: 'None' },
        ],
      },
      {
        name: 'Royal Garam Masala Blend',
        slug: 'royal-garam-masala-blend',
        sku: 'AB-RGM-250',
        categoryId: seasonings.id,
        shortDescription: 'Slow-roasted 14-spice heirloom blend for aromatic finishing notes.',
        fullDescription:
          'Crafted from whole green cardamom, Ceylon cinnamon, cloves, star anise, nutmeg, and toasted coriander seeds. Lightly dry-roasted and milled at low temperatures so every jar opens with unmistakable freshness.',
        price: 340.0,
        discountPrice: null,
        costPrice: 170.0,
        stockQuantity: 64,
        isFeatured: true,
        isPopular: false,
        image: 'https://images.unsplash.com/photo-1596040033229-a9821ebd058d?auto=format&fit=crop&w=1000&q=80',
        specs: [
          { label: 'Net Weight', value: '250 g' },
          { label: 'Spice Count', value: '14 Whole Spices' },
          { label: 'Roast Profile', value: 'Slow Dry-Roasted' },
        ],
      },
      {
        name: 'Wood-Pressed Mustard Oil',
        slug: 'wood-pressed-mustard-oil',
        sku: 'OL-WPM-1L',
        categoryId: oils.id,
        shortDescription: 'Traditional kachi ghani black mustard oil with natural pungency.',
        fullDescription:
          'Cold-extracted in traditional wooden kolhus from sun-ripened black mustard seeds. Unrefined, chemical-free, and naturally rich in MUFA and antioxidants.',
        price: 520.0,
        discountPrice: 465.0,
        costPrice: 310.0,
        stockQuantity: 45,
        isFeatured: true,
        isPopular: true,
        image: 'https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?auto=format&fit=crop&w=1000&q=80',
        specs: [
          { label: 'Volume', value: '1 Litre' },
          { label: 'Extraction', value: 'Wood Cold-Pressed' },
          { label: 'Container', value: 'Glass Bottle' },
        ],
      },
      {
        name: 'Malabar Whole Black Pepper',
        slug: 'malabar-whole-black-pepper',
        sku: 'SP-MBP-250',
        categoryId: spices.id,
        shortDescription: 'Bold Tellicherry peppercorns bursting with citrusy heat.',
        fullDescription:
          'Harvested late on the vine in the Malabar hills for full-bodied aroma and crisp bite. Perfect for pepper mills, broths, and dry rubs.',
        price: 390.0,
        discountPrice: null,
        costPrice: 220.0,
        stockQuantity: 92,
        isFeatured: false,
        isPopular: true,
        image: 'https://images.unsplash.com/photo-1532336414038-cf19250c5757?auto=format&fit=crop&w=1000&q=80',
        specs: [
          { label: 'Net Weight', value: '250 g' },
          { label: 'Grade', value: 'TGSEB Bold' },
          { label: 'Origin', value: 'Kerala, India' },
        ],
      },
      {
        name: 'Himalayan Roasted Almonds',
        slug: 'himalayan-roasted-almonds',
        sku: 'SN-HRA-400',
        categoryId: snacks.id,
        shortDescription: 'Crisp California almonds gently tumbled with pink Himalayan salt.',
        fullDescription:
          'Dry-roasted without refined palm oil for a clean, satisfying crunch. Packed with natural protein, vitamin E, and balanced sea salt seasoning.',
        price: 590.0,
        discountPrice: 525.0,
        costPrice: 360.0,
        stockQuantity: 70,
        isFeatured: false,
        isPopular: true,
        image: 'https://images.unsplash.com/photo-1508061253366-f7da158b6d46?auto=format&fit=crop&w=1000&q=80',
        specs: [
          { label: 'Net Weight', value: '400 g' },
          { label: 'Oil Used', value: 'Zero Added Oil' },
          { label: 'Seasoning', value: 'Pink Himalayan Salt' },
        ],
      },
      {
        name: 'Cold-Pressed Virgin Coconut Oil',
        slug: 'cold-pressed-virgin-coconut-oil',
        sku: 'OL-VCO-500',
        categoryId: oils.id,
        shortDescription: 'Pure aromatic coconut oil extracted from fresh coconut milk.',
        fullDescription:
          'Pressed within hours of harvest from mature coastal coconuts. Naturally clear with a delicate tropical scent suited for cooking, baking, and daily wellness.',
        price: 460.0,
        discountPrice: null,
        costPrice: 280.0,
        stockQuantity: 54,
        isFeatured: false,
        isPopular: false,
        image: 'https://images.unsplash.com/photo-1620916566398-39f1143ab7be?auto=format&fit=crop&w=1000&q=80',
        specs: [
          { label: 'Volume', value: '500 ml' },
          { label: 'Extraction', value: 'Centrifuge Cold-Pressed' },
        ],
      },
      {
        name: 'Tandoori Grill Seasoning',
        slug: 'tandoori-grill-seasoning',
        sku: 'AB-TGS-200',
        categoryId: seasonings.id,
        shortDescription: 'Smoky, tangy dry rub crafted for paneer, veggies, and roasts.',
        fullDescription:
          'Balanced blend of Kashmiri chilli, roasted cumin, kasuri methi, ginger powder, and black salt. Ready to elevate oven roasts, pan grills, and weekend barbecues.',
        price: 295.0,
        discountPrice: 255.0,
        costPrice: 140.0,
        stockQuantity: 18,
        isFeatured: false,
        isPopular: false,
        image: 'https://images.unsplash.com/photo-1506368249639-73a05d6f6488?auto=format&fit=crop&w=1000&q=80',
        specs: [
          { label: 'Net Weight', value: '200 g' },
          { label: 'Use For', value: 'Marinades & Dry Rubs' },
        ],
      },
    ];

    const createdProducts = [];
    for (const p of productsData) {
      const product = await prisma.product.create({
        data: {
          name: p.name,
          slug: p.slug,
          sku: p.sku,
          categoryId: p.categoryId,
          shortDescription: p.shortDescription,
          fullDescription: p.fullDescription,
          price: p.price,
          discountPrice: p.discountPrice,
          costPrice: p.costPrice,
          stockQuantity: p.stockQuantity,
          manageStock: true,
          status: ProductStatus.ACTIVE,
          isActive: true,
          isFeatured: p.isFeatured,
          isPopular: p.isPopular,
          seoTitle: `${p.name} | Hike Essentials`,
          seoDescription: p.shortDescription,
          createdBy: adminUser.id,
          images: {
            create: [
              {
                cloudinaryPublicId: `seed/${p.slug}`,
                imageUrl: p.image,
                altText: p.name,
                displayOrder: 0,
                isPrimary: true,
              },
            ],
          },
          specifications: {
            create: p.specs.map((s, idx) => ({
              label: s.label,
              value: s.value,
              displayOrder: idx,
            })),
          },
        },
      });
      createdProducts.push(product);
    }

    // Banners
    await prisma.banner.createMany({
      data: [
        {
          title: 'Thoughtfully Sourced Everyday Essentials',
          subtitle: 'Explore farm-fresh spices, wood-pressed oils, and artisan pantry blends. Order effortlessly via WhatsApp or Email.',
          badgeText: 'Direct From Trusted Growers',
          ctaText: 'Explore Catalog',
          ctaLink: '/products',
          imageUrl: 'https://images.unsplash.com/photo-1596040033229-a9821ebd058d?auto=format&fit=crop&w=1600&q=85',
          placement: BannerPlacement.HERO,
          displayOrder: 0,
          isActive: true,
        },
        {
          title: 'Bulk & Wholesale Orders Welcome',
          subtitle: 'Supplying cafes, restaurants, and retail partners with fresh small-batch harvests. Share your list directly on WhatsApp.',
          badgeText: 'Trade & Retail',
          ctaText: 'Shop Spices',
          ctaLink: '/products?category=organic-spices',
          imageUrl: 'https://images.unsplash.com/photo-1532336414038-cf19250c5757?auto=format&fit=crop&w=1400&q=80',
          placement: BannerPlacement.PROMO,
          displayOrder: 0,
          isActive: true,
        },
      ],
    });

    // Sample Customers & Orders (for dev dashboard visualization only)
    const c1 = await prisma.customer.create({
      data: {
        fullName: 'Aarav Mehta',
        mobile: '9876501234',
        whatsappNumber: '919876501234',
        email: 'aarav@example.com',
        companyName: 'Mehta Kitchen Supplies',
        addresses: {
          create: [
            {
              addressLine: '14 Indiranagar 100ft Road',
              city: 'Bengaluru',
              state: 'Karnataka',
              pincode: '560038',
              isDefault: true,
            },
          ],
        },
      },
    });

    const year = new Date().getFullYear();
    await prisma.orderCounter.upsert({
      where: { year },
      update: { lastSequence: 2 },
      create: { year, lastSequence: 2 },
    });

    await prisma.order.create({
      data: {
        orderNumber: `ORD-${year}-000001`,
        customerId: c1.id,
        shippingFullName: c1.fullName,
        shippingMobile: c1.mobile,
        shippingWhatsapp: c1.whatsappNumber,
        shippingEmail: c1.email,
        shippingCompany: c1.companyName,
        shippingAddress: '14 Indiranagar 100ft Road',
        shippingCity: 'Bengaluru',
        shippingState: 'Karnataka',
        shippingPincode: '560038',
        subtotal: 1940,
        shippingCharge: 0,
        discountTotal: 250,
        grandTotal: 1940,
        status: OrderStatus.CONFIRMED,
        preferredChannel: NotificationChannel.WHATSAPP,
        notificationStatus: NotificationStatus.READY,
        customerNotes: 'Please pack in airtight boxes.',
        items: {
          create: [
            {
              productId: createdProducts[0].id,
              productNameSnapshot: createdProducts[0].name,
              skuSnapshot: createdProducts[0].sku,
              unitPriceSnapshot: 360,
              originalPriceSnap: 420,
              imageUrlSnapshot: productsData[0].image,
              quantity: 3,
              lineTotal: 1080,
            },
            {
              productId: createdProducts[1].id,
              productNameSnapshot: createdProducts[1].name,
              skuSnapshot: createdProducts[1].sku,
              unitPriceSnapshot: 430,
              originalPriceSnap: 480,
              imageUrlSnapshot: productsData[1].image,
              quantity: 2,
              lineTotal: 860,
            },
          ],
        },
        statusHistory: {
          create: [
            { toStatus: OrderStatus.PENDING, note: 'Order created by customer' },
            { fromStatus: OrderStatus.PENDING, toStatus: OrderStatus.CONFIRMED, note: 'Confirmed via WhatsApp', changedById: adminUser.id },
          ],
        },
      },
    });

    await prisma.order.create({
      data: {
        orderNumber: `ORD-${year}-000002`,
        customerId: c1.id,
        shippingFullName: c1.fullName,
        shippingMobile: c1.mobile,
        shippingWhatsapp: c1.whatsappNumber,
        shippingEmail: c1.email,
        shippingCompany: c1.companyName,
        shippingAddress: '14 Indiranagar 100ft Road',
        shippingCity: 'Bengaluru',
        shippingState: 'Karnataka',
        shippingPincode: '560038',
        subtotal: 930,
        shippingCharge: 0,
        discountTotal: 110,
        grandTotal: 930,
        status: OrderStatus.PENDING,
        preferredChannel: NotificationChannel.BOTH,
        notificationStatus: NotificationStatus.READY,
        items: {
          create: [
            {
              productId: createdProducts[3].id,
              productNameSnapshot: createdProducts[3].name,
              skuSnapshot: createdProducts[3].sku,
              unitPriceSnapshot: 465,
              originalPriceSnap: 520,
              imageUrlSnapshot: productsData[3].image,
              quantity: 2,
              lineTotal: 930,
            },
          ],
        },
        statusHistory: {
          create: [{ toStatus: OrderStatus.PENDING, note: 'Order created by customer' }],
        },
      },
    });

    console.log('Development catalog seeded successfully.');
  }

  console.log('Database seed complete.');
}

main()
  .catch((err) => {
    console.error('Seed error:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
