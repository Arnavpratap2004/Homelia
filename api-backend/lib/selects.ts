/**
 * Field lists for data returned to the browser. Use these instead of `product: true` or
 * `user: true`, which would send trade prices, password hashes and refresh tokens.
 */

/** Product fields safe to show any signed-in customer next to their own order or quote */
export const LINE_PRODUCT_SELECT = {
  id: true, name: true, productCode: true, brand: true, collection: true,
  images: true, colors: true, moq: true, hsnCode: true, gstRate: true,
} as const;

/** Public catalogue fields; retail price only */
export const PUBLIC_PRODUCT_SELECT = {
  id: true, name: true, productCode: true, brand: true, category: true, collection: true,
  finish: true, texture: true, thickness: true, sheetSize: true, applications: true,
  price: true, isPriceOnRequest: true, hsnCode: true, gstRate: true, moq: true,
  stockQuantity: true, images: true, colors: true, description: true, technicalSpecs: true,
  isFeatured: true, isBestseller: true,
} as const;

/** Customer contact details shown to admins */
export const CUSTOMER_SELECT = {
  id: true, name: true, email: true, phone: true, companyName: true, gstNumber: true, stateCode: true,
} as const;
