export const SUPPLIER_IDS = ['A', 'B'] as const;
export type SupplierId = (typeof SUPPLIER_IDS)[number];

export const supplierLabel = (id: SupplierId): string => `Supplier ${id}`;

export const isSupplierId = (value: string): value is SupplierId =>
  (SUPPLIER_IDS as readonly string[]).includes(value);

/** Shape returned by the (mock) supplier APIs. */
export interface SupplierHotel {
  hotelId: string;
  name: string;
  price: number;
  city: string;
  commissionPct: number;
}

/** Shape returned to API clients. */
export interface HotelOffer {
  name: string;
  price: number;
  supplier: string;
  commissionPct: number;
}

export interface SupplierOutcome {
  status: 'ok' | 'failed';
  count?: number;
  error?: string;
}

export type SupplierOutcomes = Record<SupplierId, SupplierOutcome>;

export interface HotelOffersInput {
  city: string;
}

export interface HotelOffersResult {
  city: string;
  hotels: HotelOffer[];
  suppliers: SupplierOutcomes;
  /** True when the de-duplicated list was written to Redis. */
  cached: boolean;
}

export interface SaveHotelsInput {
  city: string;
  hotels: HotelOffer[];
  degradedSuppliers: SupplierId[];
}
