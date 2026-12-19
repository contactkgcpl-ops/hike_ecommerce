import { env } from './env';

export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: `${env.APP_NAME} API`,
    version: '1.0.0',
    description:
      'REST API for the Modern E-commerce Product Catalog & Order Management Web Application (WhatsApp & Email order flow). Ready for future Multi-Vendor / Supplier integration.',
  },
  servers: [{ url: `${env.BACKEND_URL}/api/v1`, description: 'API v1 Server' }],
  components: {
    securitySchemes: {
      cookieAuth: { type: 'apiKey', in: 'cookie', name: 'hike_access_token' },
      bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
    },
  },
  tags: [
    { name: 'Auth', description: 'Admin authentication & session management' },
    { name: 'Public Catalog', description: 'Public storefront products, categories & banners' },
    { name: 'Orders', description: 'Guest checkout & admin order management' },
    { name: 'Admin Catalog', description: 'Admin product, category & media CRUD' },
    { name: 'Customers', description: 'Admin customer records & history' },
    { name: 'Dashboard', description: 'Analytics stats & chart datasets' },
    { name: 'Settings', description: 'Storefront & notification configuration' },
  ],
  paths: {
    '/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Admin login (sets HTTP-only cookies)',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email', 'password'],
                properties: {
                  email: { type: 'string', format: 'email' },
                  password: { type: 'string' },
                },
              },
            },
          },
        },
        responses: { '200': { description: 'Signed in successfully' }, '401': { description: 'Invalid credentials' } },
      },
    },
    '/auth/refresh': { post: { tags: ['Auth'], summary: 'Rotate refresh token & issue new access token', responses: { '200': { description: 'Refreshed' } } } },
    '/auth/logout': { post: { tags: ['Auth'], summary: 'Revoke refresh token & clear auth cookies', responses: { '200': { description: 'Logged out' } } } },
    '/auth/me': { get: { tags: ['Auth'], summary: 'Get authenticated admin profile', security: [{ cookieAuth: [] }], responses: { '200': { description: 'User profile' } } } },
    '/auth/forgot-password': { post: { tags: ['Auth'], summary: 'Request password reset email', responses: { '200': { description: 'Reset link requested' } } } },
    '/auth/reset-password': { post: { tags: ['Auth'], summary: 'Reset password using time-limited token', responses: { '200': { description: 'Password reset' } } } },
    '/products': {
      get: {
        tags: ['Public Catalog'],
        summary: 'List active products with filtering, search, sort & pagination',
        parameters: [
          { name: 'search', in: 'query', schema: { type: 'string' } },
          { name: 'category', in: 'query', schema: { type: 'string' } },
          { name: 'sort', in: 'query', schema: { type: 'string', enum: ['newest', 'price_asc', 'price_desc', 'name_asc', 'popular'] } },
          { name: 'page', in: 'query', schema: { type: 'integer' } },
          { name: 'limit', in: 'query', schema: { type: 'integer' } },
        ],
        responses: { '200': { description: 'Paginated product list' } },
      },
    },
    '/products/{slug}': {
      get: {
        tags: ['Public Catalog'],
        summary: 'Get public product details by SEO slug plus related products',
        parameters: [{ name: 'slug', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Product details' }, '404': { description: 'Not found' } },
      },
    },
    '/categories': { get: { tags: ['Public Catalog'], summary: 'List active categories', responses: { '200': { description: 'Categories list' } } } },
    '/categories/{slug}': { get: { tags: ['Public Catalog'], summary: 'Get category by slug', responses: { '200': { description: 'Category' } } } },
    '/banners': { get: { tags: ['Public Catalog'], summary: 'List active hero and promo banners', responses: { '200': { description: 'Banners' } } } },
    '/settings': { get: { tags: ['Settings'], summary: 'Get public storefront settings', responses: { '200': { description: 'Public settings' } } } },
    '/orders': {
      post: {
        tags: ['Orders'],
        summary: 'Submit guest order (re-validates prices & stock on server inside DB transaction)',
        responses: { '201': { description: 'Order created with WhatsApp Click-to-Chat link' }, '400': { description: 'Validation or stock error' } },
      },
    },
    '/orders/{orderNumber}': { get: { tags: ['Orders'], summary: 'Lookup order confirmation by order number', responses: { '200': { description: 'Order confirmation' } } } },
    '/admin/products': {
      get: { tags: ['Admin Catalog'], summary: 'List all products (admin)', security: [{ cookieAuth: [] }], responses: { '200': { description: 'Products list' } } },
      post: { tags: ['Admin Catalog'], summary: 'Create product', security: [{ cookieAuth: [] }], responses: { '201': { description: 'Created' } } },
    },
    '/admin/products/{id}': {
      put: { tags: ['Admin Catalog'], summary: 'Update product', security: [{ cookieAuth: [] }], responses: { '200': { description: 'Updated' } } },
      delete: { tags: ['Admin Catalog'], summary: 'Soft-delete / archive product', security: [{ cookieAuth: [] }], responses: { '200': { description: 'Archived' } } },
    },
    '/admin/categories': {
      get: { tags: ['Admin Catalog'], summary: 'List all categories (admin)', security: [{ cookieAuth: [] }], responses: { '200': { description: 'Categories' } } },
      post: { tags: ['Admin Catalog'], summary: 'Create category', security: [{ cookieAuth: [] }], responses: { '201': { description: 'Created' } } },
    },
    '/admin/media/upload': {
      post: { tags: ['Admin Catalog'], summary: 'Upload validated JPEG/PNG/WebP images to Cloudinary', security: [{ cookieAuth: [] }], responses: { '201': { description: 'Uploaded' } } },
    },
    '/admin/orders': { get: { tags: ['Orders'], summary: 'List orders (admin)', security: [{ cookieAuth: [] }], responses: { '200': { description: 'Orders' } } } },
    '/admin/orders/export': { get: { tags: ['Orders'], summary: 'Export orders CSV', security: [{ cookieAuth: [] }], responses: { '200': { description: 'CSV download' } } } },
    '/admin/orders/{id}': { get: { tags: ['Orders'], summary: 'Get order details', security: [{ cookieAuth: [] }], responses: { '200': { description: 'Order details' } } } },
    '/admin/orders/{id}/status': { patch: { tags: ['Orders'], summary: 'Update order status & append history', security: [{ cookieAuth: [] }], responses: { '200': { description: 'Updated' } } } },
    '/admin/customers': { get: { tags: ['Customers'], summary: 'List customers', security: [{ cookieAuth: [] }], responses: { '200': { description: 'Customers' } } } },
    '/admin/dashboard/stats': { get: { tags: ['Dashboard'], summary: 'Dashboard KPI metrics', security: [{ cookieAuth: [] }], responses: { '200': { description: 'Stats' } } } },
    '/admin/dashboard/charts': { get: { tags: ['Dashboard'], summary: 'Dashboard chart datasets', security: [{ cookieAuth: [] }], responses: { '200': { description: 'Charts' } } } },
    '/admin/settings': {
      get: { tags: ['Settings'], summary: 'Get admin settings', security: [{ cookieAuth: [] }], responses: { '200': { description: 'Settings' } } },
      put: { tags: ['Settings'], summary: 'Update store settings', security: [{ cookieAuth: [] }], responses: { '200': { description: 'Updated' } } },
    },
  },
};
