import React from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import Select, { type SingleValue, type StylesConfig } from 'react-select';
import Layout from '../../components/layout/Layout';
import ConfirmationModal from '../../components/ui/ConfirmationModal';
import { orderService } from '../../features/orders';
import { authService } from '../../features/auth';
import productService from '../../features/products/api/productService';
import type { Order, VendorOrderUpdatePayload } from '../../types/order';
import type { Product } from '../../types/product';
import type { City } from '../../types/auth';

interface OrderEditItem {
  id?: number;
  productId: number;
  quantity: number;
  price: string;
}

interface OrderEditForm {
  paymentType: number;
  paymentStatus: number;
  orderStatus: number;
  city: string;
  deliveryDate: string;
  address: string;
  additionalInfo: string;
  discountPercent: string;
  items: OrderEditItem[];
}

interface CitySelectOption {
  value: string;
  label: string;
}

const paymentTypeOptions = [
  { value: 1, label: 'При получении' },
  { value: 2, label: 'Банковский перевод' },
  { value: 3, label: 'Консигнация' },
];
const paymentStatusOptions = [
  { value: 1, label: 'Ожидает оплату' },
  { value: 2, label: 'Оплачено' },
];
const orderStatusOptions = [
  { value: 1, label: 'Создан' },
  { value: 2, label: 'Заказ принят' },
  { value: 3, label: 'Готов к отправке' },
  { value: 4, label: 'В доставке' },
  { value: 5, label: 'Доставлен' },
  { value: 6, label: 'Завершен' },
  { value: 7, label: 'Отменен' },
  { value: 8, label: 'Возврат' },
];

const formatMoney = (value: number | string) => Number(value || 0).toLocaleString('ru-RU');
const toDateInputValue = (value?: string | null) => value?.slice(0, 10) ?? '';

const citySelectStyles: StylesConfig<CitySelectOption, false> = {
  control: (base, state) => ({
    ...base,
    minHeight: '46px',
    marginTop: '0.5rem',
    borderColor: state.isFocused ? '#f97316' : '#e2e8f0',
    borderRadius: '0.75rem',
    boxShadow: state.isFocused ? '0 0 0 2px rgba(249, 115, 22, 0.2)' : 'none',
    '&:hover': {
      borderColor: state.isFocused ? '#f97316' : '#cbd5e1',
    },
  }),
  input: (base) => ({
    ...base,
    color: '#334155',
    fontSize: '0.875rem',
  }),
  menu: (base) => ({
    ...base,
    zIndex: 40,
  }),
  option: (base, state) => ({
    ...base,
    backgroundColor: state.isSelected ? '#f97316' : state.isFocused ? '#fff7ed' : '#ffffff',
    color: state.isSelected ? '#ffffff' : '#334155',
    fontSize: '0.875rem',
  }),
  placeholder: (base) => ({
    ...base,
    color: '#94a3b8',
    fontSize: '0.875rem',
  }),
  singleValue: (base) => ({
    ...base,
    color: '#334155',
    fontSize: '0.875rem',
  }),
};

const getOrderCityId = (order: Order): string => {
  const city = order.city;

  if (!city) return '';
  if (typeof city === 'object') return String(city.id);
  return String(city);
};

const createEditForm = (order: Order): OrderEditForm => ({
  paymentType: order.paymentType,
  paymentStatus: order.paymentStatus,
  orderStatus: order.orderStatus,
  city: getOrderCityId(order),
  deliveryDate: toDateInputValue(order.deliveryDate),
  address: order.address ?? '',
  additionalInfo: order.additionalInfo ?? '',
  discountPercent: order.discountPercent ?? '',
  items: order.products.map((product) => ({
    id: product.id,
    productId: product.product_id,
    quantity: product.quantity,
    price: product.price,
  })),
});

const OrderDetailsPage: React.FC = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [order, setOrder] = React.useState<Order | null>(null);
  const [form, setForm] = React.useState<OrderEditForm | null>(null);
  const [cities, setCities] = React.useState<City[]>([]);
  const [products, setProducts] = React.useState<Product[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [isSaving, setIsSaving] = React.useState(false);
  const [isInvoiceGenerating, setIsInvoiceGenerating] = React.useState(false);
  const [isForceInvoiceModalOpen, setIsForceInvoiceModalOpen] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [vatMode, setVatMode] = React.useState<"none" | "zero" | "16">("none");
  const [invoiceSuccess, setInvoiceSuccess] = React.useState<string | null>(null);

  React.useEffect(() => {
    const loadData = async () => {
      const orderId = Number(id);
      if (!orderId) {
        setError('Некорректный ID заказа.');
        setIsLoading(false);
        return;
      }

      setIsLoading(true);
      setError(null);

      try {
        const [orderDetails, cityList] = await Promise.all([
          orderService.getOrder(orderId),
          authService.getCities(),
        ]);
        setOrder(orderDetails);
        setVatMode(orderDetails.invoiceVatMode || "none");
        setForm(createEditForm(orderDetails));
        setCities(cityList);

        const vendorId = Number(localStorage.getItem('vendorId'));
        if (vendorId) {
          const vendorProducts = await productService.getVendorProducts(vendorId);
          setProducts(vendorProducts);
        }
      } catch (loadError) {
        console.error('Ошибка при загрузке заказа:', loadError);
        setError(loadError instanceof Error ? loadError.message : 'Не удалось загрузить заказ.');
      } finally {
        setIsLoading(false);
      }
    };

    loadData();
  }, [id]);

  const updateItem = (index: number, patch: Partial<OrderEditItem>) => {
    setForm((current) => {
      if (!current) return current;

      return {
        ...current,
        items: current.items.map((item, itemIndex) => {
          if (itemIndex !== index) return item;

          const nextItem = { ...item, ...patch };
          if (patch.productId !== undefined) {
            const product = products.find((candidate) => candidate.id === patch.productId);
            if (product) {
              nextItem.price = String(product.price);
            }
          }
          return nextItem;
        }),
      };
    });
  };

  const addItem = () => {
    const firstProduct = products[0];
    setForm((current) => {
      if (!current) return current;

      return {
        ...current,
        items: [
          ...current.items,
          {
            productId: firstProduct?.id ?? 0,
            quantity: 1,
            price: String(firstProduct?.price ?? '0'),
          },
        ],
      };
    });
  };

  const removeItem = (index: number) => {
    setForm((current) => {
      if (!current) return current;
      return {
        ...current,
        items: current.items.filter((_, itemIndex) => itemIndex !== index),
      };
    });
  };

  const productsTotal = React.useMemo(() => {
    if (!form) return 0;
    return form.items.reduce((sum, item) => sum + (Number(item.price) || 0) * item.quantity, 0);
  }, [form]);

  const cityOptions = React.useMemo<CitySelectOption[]>(
    () => cities.map((city) => ({ value: String(city.id), label: city.name })),
    [cities]
  );

  const selectedCityOption = React.useMemo(
    () => {
      if (!form?.city) return null;

      const option = cityOptions.find((item) => item.value === form.city);
      if (option) return option;

      return order?.cityDisplay ? { value: form.city, label: order.cityDisplay } : null;
    },
    [cityOptions, form?.city, order?.cityDisplay]
  );

  const handleCityChange = (option: SingleValue<CitySelectOption>) => {
    if (!form) return;
    setForm({ ...form, city: option?.value ?? '' });
  };

  const buildOrderUpdatePayload = (): VendorOrderUpdatePayload | null => {
    if (!form) return null;

    const validItems = form.items.filter((item) => item.productId && item.quantity > 0);
    if (validItems.length === 0) {
      setError('Добавьте хотя бы один товар в заказ.');
      return null;
    }

    return {
      sell_product: validItems.map((item) => ({
        id: item.id,
        product_id: item.productId,
        quantity: item.quantity,
        price: item.price,
      })),
      payment_type: form.paymentType,
      payment_status: form.paymentStatus,
      order_status: form.orderStatus,
      city: Number(form.city) || 0,
      delevery_date: form.deliveryDate || null,
      address: form.address,
      additional_info: form.additionalInfo || null,
      discount_percent: form.discountPercent ? Number(form.discountPercent) : null,
    };
  };

  const saveOrderChanges = async (): Promise<Order | null> => {
    if (!order) return null;

    const payload = buildOrderUpdatePayload();
    if (!payload) return null;

    const updatedOrder = await orderService.updateOrder(order.id, payload);
    setOrder(updatedOrder);
    setForm(createEditForm(updatedOrder));
    return updatedOrder;
  };

  const handleSave = async () => {
    if (!order || !form) return;

    setIsSaving(true);
    setError(null);

    try {
      await saveOrderChanges();
    } catch (saveError) {
      console.error('Ошибка при сохранении заказа:', saveError);
      setError(saveError instanceof Error ? saveError.message : 'Не удалось сохранить заказ.');
    } finally {
      setIsSaving(false);
    }
  };

  const generateInvoicePdf = async (force: boolean) => {
    if (!order || !form) return;

    setIsInvoiceGenerating(true);
    setError(null);
    setInvoiceSuccess(null);

    try {
      const updatedOrder = await saveOrderChanges();
      if (!updatedOrder) return;

      if (!updatedOrder.vendorId || !updatedOrder.buyerId) {
        setError('Не найден ID поставщика или покупателя для создания СНО.');
        return;
      }

      await orderService.generateInvoicePdf({
        order_id: updatedOrder.id,
        vendor_id: updatedOrder.vendorId,
        buyer_id: updatedOrder.buyerId,
        force,
        vat_mode: vatMode,
      });
      const refreshedOrder = await orderService.getOrder(updatedOrder.id);
      setOrder(refreshedOrder);
      setForm(createEditForm(refreshedOrder));
      setInvoiceSuccess(force ? 'СНО пересоздан.' : 'СНО создан.');
      setIsForceInvoiceModalOpen(false);
    } catch (invoiceError) {
      const message = invoiceError instanceof Error ? invoiceError.message : 'Не удалось создать СНО.';

      if (!force && message.includes('force=true')) {
        setIsForceInvoiceModalOpen(true);
      } else {
        setError(message);
      }
    } finally {
      setIsInvoiceGenerating(false);
    }
  };

  const handleCreateInvoice = () => {
    generateInvoicePdf(false);
  };

  const handleForceCreateInvoice = () => {
    generateInvoicePdf(true);
  };

  if (isLoading) {
    return (
      <Layout>
        <div className="flex min-h-[50vh] items-center justify-center">
          <div className="h-12 w-12 animate-spin rounded-full border-b-2 border-t-2 border-orange-500" />
        </div>
      </Layout>
    );
  }

  if (!order || !form) {
    return (
      <Layout>
        <div className="rounded-2xl border border-red-100 bg-red-50 p-6 text-red-700">
          {error || 'Заказ не найден.'}
        </div>
      </Layout>
    );
  }

  const selectedPaymentStatusLabel =
    paymentStatusOptions.find((option) => option.value === form.paymentStatus)?.label ?? order.paymentStatusLabel;
  const isPaymentPaid = selectedPaymentStatusLabel === 'Оплачено';

  return (
    <Layout>
      <div className="space-y-5 sm:space-y-6">
        <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <button
              type="button"
              onClick={() => navigate('/dashboard/orders')}
              className="mb-4 text-sm font-medium text-slate-500 transition-colors hover:text-orange-600"
            >
              Назад к заказам
            </button>
            <p className="text-sm font-medium text-slate-500">Заказ #{order.number}</p>
            {order.firmName && (
              <h1 className="mt-1 text-2xl font-bold uppercase tracking-wide text-slate-900 sm:text-3xl">
                {order.firmName}
              </h1>
            )}
            <p className={`${order.firmName ? 'mt-2' : 'mt-1'} text-base font-semibold text-slate-700 sm:text-lg`}>
              {order.customer}
            </p>
            <p className="mt-2 text-sm text-slate-500">
              {new Date(order.date).toLocaleString('ru-RU')} · {order.phone || 'Телефон не указан'}
            </p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row lg:flex-col">
            {order.invoicePdf && (
              <a
                href={order.invoicePdf}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50"
              >
                Открыть СНО
              </a>
            )}
            {order.paidInvoicePdf && (
              <a
                href={order.paidInvoicePdf}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50"
              >
                <span>Открыть ПП</span>
                <span className="group relative inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-xs font-bold text-slate-500">
                  ?
                  <span className="pointer-events-none absolute bottom-full right-0 z-20 mb-2 w-max max-w-48 rounded-lg bg-slate-900 px-3 py-2 text-xs font-medium text-white opacity-0 shadow-lg transition-opacity group-hover:opacity-100 group-focus:opacity-100">
                    Платежное Поручение
                  </span>
                </span>
              </a>
            )}
            <button
              type="button"
              onClick={isPaymentPaid ? handleSave : handleCreateInvoice}
              disabled={isPaymentPaid ? isSaving : isInvoiceGenerating}
              className="inline-flex items-center justify-center rounded-xl bg-orange-600 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-orange-700 disabled:opacity-60"
            >
              {isPaymentPaid
                ? isSaving
                  ? 'Сохраняем...'
                  : 'Сохранить'
                : isInvoiceGenerating
                  ? 'Создаем СНО...'
                  : order.invoicePdf
                    ? 'Пересоздать СНО'
                    : 'Создать СНО'}
            </button>
          </div>
        </div>

        {error && (
          <div className="rounded-2xl border border-red-100 bg-red-50 p-4 text-sm font-medium text-red-700">
            {error}
          </div>
        )}

        {!isPaymentPaid && <section className="mb-5 rounded-xl border border-slate-200 bg-white p-4">
          <label className="block text-sm font-semibold">НДС в счёте<select value={vatMode} onChange={(event) => setVatMode(event.target.value as "none" | "zero" | "16")} className="ml-3 rounded-lg border p-2"><option value="none">Без НДС</option><option value="zero">НДС 0%</option><option value="16">НДС 16% — включён в цену</option></select></label>
          <p className="mt-2 text-sm text-slate-500">Итоговая сумма заказа не меняется. При 16% налог выделяется из цены: сумма × 16 / 116.</p>
        </section>}
        {invoiceSuccess && (
          <div className="rounded-2xl border border-green-100 bg-green-50 p-4 text-sm font-medium text-green-700">
            {invoiceSuccess}
          </div>
        )}

        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            <label className="block">
              <span className="text-sm font-semibold text-slate-700">Тип оплаты</span>
              <select
                value={form.paymentType}
                onChange={(event) => setForm({ ...form, paymentType: Number(event.target.value) })}
                className="mt-2 block w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20"
              >
                {paymentTypeOptions.map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="text-sm font-semibold text-slate-700">Статус оплаты</span>
              <select
                value={form.paymentStatus}
                onChange={(event) => setForm({ ...form, paymentStatus: Number(event.target.value) })}
                className="mt-2 block w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20"
              >
                {paymentStatusOptions.map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="text-sm font-semibold text-slate-700">Статус заказа</span>
              <select
                value={form.orderStatus}
                onChange={(event) => setForm({ ...form, orderStatus: Number(event.target.value) })}
                className="mt-2 block w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20"
              >
                {orderStatusOptions.map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
            </label>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-[minmax(220px,1fr)_220px_minmax(280px,2fr)_120px]">
            <label className="block">
              <span className="text-sm font-semibold text-slate-700">Город</span>
              <Select<CitySelectOption, false>
                value={selectedCityOption}
                onChange={handleCityChange}
                options={cityOptions}
                styles={citySelectStyles}
                placeholder="Выберите город"
                noOptionsMessage={() => 'Город не найден'}
                isClearable
                isSearchable
              />
            </label>

            <label className="block">
              <span className="text-sm font-semibold text-slate-700">Дата доставки</span>
              <input
                type="date"
                value={form.deliveryDate}
                onChange={(event) => setForm({ ...form, deliveryDate: event.target.value })}
                className="mt-2 block w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20"
              />
            </label>

            <label className="block">
              <span className="text-sm font-semibold text-slate-700">Адрес</span>
              <input
                value={form.address}
                onChange={(event) => setForm({ ...form, address: event.target.value })}
                className="mt-2 block w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20"
              />
            </label>

            <label className="block">
              <span className="text-sm font-semibold text-slate-700">Скидка, %</span>
              <input
                type="number"
                min="0"
                max="100"
                value={form.discountPercent}
                onChange={(event) => setForm({ ...form, discountPercent: event.target.value })}
                className="mt-2 block w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-center text-sm text-slate-700 outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20"
              />
            </label>
          </div>

          <label className="mt-5 block">
            <span className="text-sm font-semibold text-slate-700">Дополнительная информация</span>
            <textarea
              value={form.additionalInfo}
              onChange={(event) => setForm({ ...form, additionalInfo: event.target.value })}
              className="mt-2 block min-h-28 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20"
            />
          </label>
        </section>

        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-col gap-3 border-b border-slate-200 bg-slate-50 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Товары в заказе</h2>
              <p className="mt-1 text-sm text-slate-500">Цена берется из карточки товара, итог считается от количества.</p>
            </div>
            <button
              type="button"
              onClick={addItem}
              className="rounded-xl border border-orange-200 bg-white px-4 py-2 text-sm font-semibold text-orange-600 transition-colors hover:bg-orange-50 disabled:text-slate-400"
              disabled={products.length === 0}
            >
              Добавить товар
            </button>
          </div>

          <div className="space-y-3 p-4 md:hidden">
            {form.items.map((item, index) => {
              const unitPrice = Number(item.price) || 0;
              const rowTotal = unitPrice * item.quantity;

              return (
                <article key={`${item.id ?? 'new-mobile'}-${index}`} className="rounded-2xl border border-slate-200 bg-white p-4">
                  <label className="block">
                    <span className="text-xs font-semibold uppercase text-slate-400">Товар</span>
                    <select
                      value={item.productId}
                      onChange={(event) => updateItem(index, { productId: Number(event.target.value) })}
                      className="mt-2 block w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20"
                    >
                      <option value={0}>Выберите товар</option>
                      {products.map((product) => (
                        <option key={product.id} value={product.id}>{product.name}</option>
                      ))}
                    </select>
                  </label>

                  <div className="mt-3 grid grid-cols-2 gap-3">
                    <label className="block">
                      <span className="text-xs font-semibold uppercase text-slate-400">Кол-во</span>
                      <input
                        type="number"
                        min="1"
                        value={item.quantity}
                        onChange={(event) => updateItem(index, { quantity: Number(event.target.value) })}
                        className="mt-2 block w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20"
                      />
                    </label>
                    <div>
                      <span className="text-xs font-semibold uppercase text-slate-400">Цена</span>
                      <div className="mt-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-500">
                        {formatMoney(unitPrice)} ₸/шт
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-4 py-3">
                    <div>
                      <p className="text-xs font-semibold uppercase text-slate-400">Сумма</p>
                      <p className="mt-1 text-lg font-bold text-slate-900">{formatMoney(rowTotal)} ₸</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeItem(index)}
                      className="rounded-xl px-3 py-2 text-sm font-semibold text-red-600 hover:bg-red-50 disabled:text-slate-400"
                      disabled={form.items.length === 1}
                    >
                      Удалить
                    </button>
                  </div>
                </article>
              );
            })}

            <div className="rounded-2xl bg-slate-50 p-4 text-right">
              <p className="text-xs font-semibold uppercase text-slate-400">Итого по товарам</p>
              <p className="text-2xl font-bold text-slate-900">{formatMoney(productsTotal)} ₸</p>
            </div>
          </div>

          <div className="hidden overflow-x-auto md:block">
            <div className="min-w-[980px]">
              <div className="grid grid-cols-[minmax(320px,1fr)_120px_150px_160px_120px] gap-4 border-b border-slate-200 px-5 py-3 text-xs font-semibold uppercase text-slate-400">
                <span>Товар</span>
                <span>Количество</span>
                <span>Цена</span>
                <span>Сумма</span>
                <span className="text-right">Действие</span>
              </div>
              <div className="divide-y divide-slate-100">
                {form.items.map((item, index) => {
                  const unitPrice = Number(item.price) || 0;
                  const rowTotal = unitPrice * item.quantity;

                  return (
                    <div key={`${item.id ?? 'new'}-${index}`} className="grid grid-cols-[minmax(320px,1fr)_120px_150px_160px_120px] gap-4 px-5 py-4">
                      <select
                        value={item.productId}
                        onChange={(event) => updateItem(index, { productId: Number(event.target.value) })}
                        className="block w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20"
                      >
                        <option value={0}>Выберите товар</option>
                        {products.map((product) => (
                          <option key={product.id} value={product.id}>{product.name}</option>
                        ))}
                      </select>
                      <input
                        type="number"
                        min="1"
                        value={item.quantity}
                        onChange={(event) => updateItem(index, { quantity: Number(event.target.value) })}
                        className="block w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20"
                      />
                      <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-500">
                        {formatMoney(unitPrice)} ₸/шт
                      </div>
                      <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-bold text-slate-900">
                        {formatMoney(rowTotal)} ₸
                      </div>
                      <button
                        type="button"
                        onClick={() => removeItem(index)}
                        className="rounded-xl px-4 py-3 text-right text-sm font-semibold text-red-600 transition-colors hover:bg-red-50 disabled:text-slate-400"
                        disabled={form.items.length === 1}
                      >
                        Удалить
                      </button>
                    </div>
                  );
                })}
              </div>
              <div className="flex justify-end border-t border-slate-200 bg-slate-50 px-5 py-4">
                <div className="text-right">
                  <p className="text-xs font-semibold uppercase text-slate-400">Итого по товарам</p>
                  <p className="text-2xl font-bold text-slate-900">{formatMoney(productsTotal)} ₸</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-end">
            <button
              type="button"
              onClick={() => setForm(createEditForm(order))}
              className="rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50"
              disabled={isSaving}
            >
              Сбросить
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="rounded-xl bg-orange-600 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-orange-700 disabled:opacity-60"
              disabled={isSaving}
            >
              {isSaving ? 'Сохраняем...' : 'Сохранить'}
            </button>
          </div>
        </section>
      </div>

      <ConfirmationModal
        isOpen={isForceInvoiceModalOpen}
        title="СНО уже был создан"
        message="СНО уже был создан, пересоздать его?"
        confirmText="Да"
        cancelText="Нет"
        onConfirm={handleForceCreateInvoice}
        onCancel={() => setIsForceInvoiceModalOpen(false)}
        type="warning"
      />
    </Layout>
  );
};

export default OrderDetailsPage;
