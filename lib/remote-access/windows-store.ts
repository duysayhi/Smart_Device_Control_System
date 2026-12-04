export function windowsStoreProductUrl(raw = process.env.WINDOWS_STORE_PRODUCT_ID) {
  const id = raw?.trim().toUpperCase();
  return id && /^[A-Z0-9]{12}$/.test(id) ? new URL(`https://apps.microsoft.com/detail/${id}`) : null;
}
