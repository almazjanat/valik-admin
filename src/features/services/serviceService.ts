import { api } from '../../utils/axiosConfig';
import type { ServiceListing, ServiceListingPayload } from '../../types/service';

const toFormData = (payload: ServiceListingPayload) => {
  const data = new FormData();
  data.append('name', payload.name);
  data.append('description', payload.description);
  data.append('sub_category', String(payload.sub_category));
  data.append('phone', payload.phone);
  data.append('active', String(payload.active));
  if (payload.price_from) data.append('price_from', payload.price_from);
  payload.images?.forEach((image) => data.append('images', image, image.name));
  return data;
};

export const serviceService = {
  async mine(): Promise<ServiceListing[]> {
    const response = await api.get<ServiceListing[]>('/product/services/mine/');
    return Array.isArray(response.data) ? response.data : [];
  },
  async create(payload: ServiceListingPayload): Promise<ServiceListing> {
    const response = await api.post<ServiceListing>('/product/services/', toFormData(payload));
    return response.data;
  },
  async update(id: number, payload: ServiceListingPayload): Promise<ServiceListing> {
    const response = await api.patch<ServiceListing>(`/product/services/${id}/`, toFormData(payload));
    return response.data;
  },
  async remove(id: number): Promise<void> {
    await api.delete(`/product/services/${id}/`);
  },
};
