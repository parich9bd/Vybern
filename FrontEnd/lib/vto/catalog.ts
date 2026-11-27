export type VtoProductId =
  | 'demo:aurelio'
  | 'demo:valentino'
  | 'demo:lorenzo'
  | 'demo:marcello'
  | 'demo:serena'
  | 'demo:vittoria'
  | 'reference:khronos';

export type VtoProduct = Readonly<{
  id: VtoProductId;
  name: string;
  image: string;
  manifest: string;
  assetStatus: 'experimental' | 'reference';
  developmentReference?: boolean;
}>;

export const vtoProducts: readonly VtoProduct[] = [
  { id: 'demo:aurelio', name: 'AURELIO', image: '/images/demo-products/aurelio.webp', manifest: '/virtual-try-on/products/demo-aurelio/product.development.json', assetStatus: 'experimental' },
  { id: 'demo:valentino', name: 'VALENTINO', image: '/images/demo-products/valentino.webp', manifest: '/virtual-try-on/products/demo-valentino/product.development.json', assetStatus: 'experimental' },
  { id: 'demo:lorenzo', name: 'LORENZO', image: '/images/demo-products/lorenzo.webp', manifest: '/virtual-try-on/products/demo-lorenzo/product.development.json', assetStatus: 'experimental' },
  { id: 'demo:marcello', name: 'MARCELLO', image: '/images/demo-products/marcello.webp', manifest: '/virtual-try-on/products/demo-marcello/product.development.json', assetStatus: 'experimental' },
  { id: 'demo:serena', name: 'SERENA', image: '/images/demo-products/serena.webp', manifest: '/virtual-try-on/products/demo-serena/product.development.json', assetStatus: 'experimental' },
  { id: 'demo:vittoria', name: 'VITTORIA', image: '/images/demo-products/vittoria.webp', manifest: '/virtual-try-on/products/demo-vittoria/product.development.json', assetStatus: 'experimental' },
  { id: 'reference:khronos', name: 'KHRONOS', image: '', manifest: '/virtual-try-on/products/sunglasses-khronos/product.json', assetStatus: 'reference', developmentReference: true },
];

export function resolveVtoProduct(id: string | null | undefined): VtoProduct | null {
  if (!id) return vtoProducts.find((product) => product.id === 'demo:valentino') ?? null;
  return vtoProducts.find((product) => product.id === id) ?? null;
}

export function vtoProductOptions(includeReference = false) {
  return vtoProducts.filter((product) => includeReference || !product.developmentReference);
}
