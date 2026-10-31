export interface ServiceListing {
  id: number;
  vendor: number;
  vendor_name?: string;
  sub_category: number;
  sub_category_detail?: { id: number; name: string; category: number };
  category?: { id: number; name: string; kind: 'service' };
  name: string;
  description: string;
  price_from: string | null;
  phone: string;
  image: string | null;
  photos: Array<{ id: number; image: string; image_url: string | null; position: number }>;
  active: boolean;
  created_at: string;
}

export interface ServiceListingPayload {
  name: string;
  description: string;
  sub_category: number;
  price_from?: string;
  phone: string;
  images?: File[];
  active: boolean;
}
