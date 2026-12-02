export type DemoAccessoryColour = 'espresso' | 'champagne' | 'ivory' | 'black';
export type DemoAccessoryKey = 'milano' | 'aurea' | 'seta' | 'cura' | 'firenze' | 'atelier';

export type DemoAccessory = Readonly<{
  id: string;
  key: DemoAccessoryKey;
  image: string;
  variants: readonly Readonly<{
    id: string;
    colour: DemoAccessoryColour;
    swatch: string;
    amountMinor: number;
    originalAmountMinor?: number;
    available: boolean;
  }>[];
}>;

// Presentation-only data. These entries never reach the backend catalogue,
// real cart, checkout or payment flows.
export const demoAccessories: readonly DemoAccessory[] = [
  { id: 'demo-accessory:milano', key: 'milano', image: '/images/accessories/milano-case.webp', variants: [{ id: 'espresso', colour: 'espresso', swatch: '#4a2a1c', amountMinor: 9800, originalAmountMinor: 12500, available: true }, { id: 'black', colour: 'black', swatch: '#1d1a18', amountMinor: 9800, available: true }] },
  { id: 'demo-accessory:aurea', key: 'aurea', image: '/images/accessories/aurea-chain.webp', variants: [{ id: 'champagne', colour: 'champagne', swatch: '#c8a76b', amountMinor: 7200, available: true }, { id: 'espresso', colour: 'espresso', swatch: '#543324', amountMinor: 7200, available: true }] },
  { id: 'demo-accessory:seta', key: 'seta', image: '/images/accessories/seta-cloth.webp', variants: [{ id: 'ivory', colour: 'ivory', swatch: '#eee4d3', amountMinor: 3200, originalAmountMinor: 4000, available: true }, { id: 'espresso', colour: 'espresso', swatch: '#533222', amountMinor: 3200, available: true }] },
  { id: 'demo-accessory:cura', key: 'cura', image: '/images/accessories/cura-kit.webp', variants: [{ id: 'champagne', colour: 'champagne', swatch: '#c5a269', amountMinor: 6800, available: true }, { id: 'ivory', colour: 'ivory', swatch: '#ede2cf', amountMinor: 6800, available: false }] },
  { id: 'demo-accessory:firenze', key: 'firenze', image: '/images/accessories/firenze-cord.webp', variants: [{ id: 'espresso', colour: 'espresso', swatch: '#4b2b1d', amountMinor: 6400, available: true }, { id: 'black', colour: 'black', swatch: '#1d1a18', amountMinor: 6400, available: true }] },
  { id: 'demo-accessory:atelier', key: 'atelier', image: '/images/accessories/atelier-gift-set.webp', variants: [{ id: 'espresso', colour: 'espresso', swatch: '#48291c', amountMinor: 22000, originalAmountMinor: 26800, available: true }, { id: 'champagne', colour: 'champagne', swatch: '#c8a76b', amountMinor: 22000, available: true }] },
];
