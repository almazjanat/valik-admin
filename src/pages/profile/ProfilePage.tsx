/**
 * Страница профиля поставщика
 */
import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRightOnRectangleIcon } from '@heroicons/react/24/outline';
import Select, { type SingleValue, type StylesConfig } from 'react-select';
import { authService } from '../../features/auth';
import Layout from '../../components/layout/Layout';
import FactoryMediaEditor from '../../components/profile/FactoryMediaEditor';
import { useAuth } from '../../contexts/AuthContextBase';
import type {
  City,
  Supplier,
  SupplierProfileUpdatePayload,
  WarehouseTemplate,
  WarehouseTemplatePayload
} from '../../types/auth';

interface ProfileFormState {
  iin: string;
  name: string;
  phone: string;
  iik: string;
  bik: string;
  bank_name: string;
  kbe: string;
  knp: string;
  city: string;
  address: string;
}

interface WarehouseTemplateFormState {
  id: string;
  name: string;
  city: string;
  address: string;
  map_url: string;
}

interface CitySelectOption {
  value: string;
  label: string;
}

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

const getCityId = (supplier?: Supplier | null): string => {
  const city = supplier?.city;

  if (!city) return '';
  if (typeof city === 'object') return String(city.id);
  return String(city);
};

const getWarehouseTemplateCityId = (template: WarehouseTemplate | null, cities: City[]): string => {
  const city = template?.city;

  if (!city) return '';
  if (typeof city === 'object') return String(city.id);
  if (typeof city === 'number') return String(city);

  const cityById = cities.find((item) => String(item.id) === city);
  if (cityById) return String(cityById.id);

  const cityByName = cities.find((item) => item.name.toLowerCase() === city.toLowerCase());
  return cityByName ? String(cityByName.id) : '';
};

const getWarehouseTemplateId = (template: WarehouseTemplate | null): string => {
  if (!template?.id) return '';
  return String(template.id);
};

const createFormState = (supplier?: Supplier | null): ProfileFormState => ({
  iin: supplier?.iin ?? '',
  name: supplier?.name ?? '',
  phone: supplier?.phone ?? '',
  iik: supplier?.iik ?? '',
  bik: supplier?.bik ?? '',
  bank_name: supplier?.bank_name ?? '',
  kbe: supplier?.kbe ?? '',
  knp: supplier?.knp ?? '',
  city: getCityId(supplier),
  address: supplier?.address ?? '',
});

const createWarehouseTemplateFormState = (
  template: WarehouseTemplate | null,
  cities: City[],
  fallbackId = ''
): WarehouseTemplateFormState => ({
  id: getWarehouseTemplateId(template) || fallbackId,
  name: template?.name ?? '',
  city: getWarehouseTemplateCityId(template, cities),
  address: template?.address ?? '',
  map_url: template?.map_url ?? '',
});

const emptyWarehouseTemplateForm: WarehouseTemplateFormState = {
  id: '',
  name: '',
  city: '',
  address: '',
  map_url: '',
};

const ProfilePage: React.FC = () => {
  const navigate = useNavigate();
  const { supplier } = useAuth();
  const [profile, setProfile] = useState<Supplier | null>(supplier ?? null);
  const [cities, setCities] = useState<City[]>([]);
  const [form, setForm] = useState<ProfileFormState>(() => createFormState(supplier));
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [warehouseTemplates, setWarehouseTemplates] = useState<WarehouseTemplate[]>([]);
  const [warehouseForm, setWarehouseForm] = useState<WarehouseTemplateFormState>(emptyWarehouseTemplateForm);
  const [isWarehouseLoading, setIsWarehouseLoading] = useState(true);
  const [warehouseAction, setWarehouseAction] = useState<'create' | 'update' | 'delete' | null>(null);
  const [warehouseError, setWarehouseError] = useState<string | null>(null);
  const [warehouseSuccess, setWarehouseSuccess] = useState<string | null>(null);

  useEffect(() => {
    document.title = 'Профиль | Valik.kz';
  }, []);

  useEffect(() => {
    const loadProfileData = async () => {
      setIsLoading(true);
      setError(null);

      try {
        const [currentSupplier, cityList] = await Promise.all([
          authService.getCurrentUser(),
          authService.getCities(),
        ]);

        const nextProfile = currentSupplier ?? supplier ?? null;
        setProfile(nextProfile);
        setForm(createFormState(nextProfile));
        setCities(cityList);

        try {
          setIsWarehouseLoading(true);
          const templates = await authService.getWarehouseTemplates();
          setWarehouseTemplates(templates);
        } catch (warehouseLoadError) {
          console.error('Ошибка при загрузке шаблонов складов:', warehouseLoadError);
          setWarehouseError(
            warehouseLoadError instanceof Error ? warehouseLoadError.message : 'Не удалось загрузить список складов'
          );
        } finally {
          setIsWarehouseLoading(false);
        }
      } catch (loadError) {
        console.error('Ошибка при загрузке профиля:', loadError);
        setError(loadError instanceof Error ? loadError.message : 'Не удалось загрузить данные профиля');
      } finally {
        setIsLoading(false);
        setIsWarehouseLoading(false);
      }
    };

    loadProfileData();
  }, [supplier]);

  const selectedCityName = useMemo(() => {
    const city = cities.find((item) => String(item.id) === form.city);
    return city?.name ?? 'Не выбран';
  }, [cities, form.city]);

  const cityOptions = useMemo<CitySelectOption[]>(
    () => cities.map((city) => ({ value: String(city.id), label: city.name })),
    [cities]
  );

  const selectedProfileCityOption = useMemo(
    () => cityOptions.find((option) => option.value === form.city) ?? null,
    [cityOptions, form.city]
  );

  const selectedWarehouseCityOption = useMemo(
    () => cityOptions.find((option) => option.value === warehouseForm.city) ?? null,
    [cityOptions, warehouseForm.city]
  );

  const getTemplateCityName = (template: WarehouseTemplate) => {
    const city = template.city;

    if (!city) return 'Город не выбран';
    if (typeof city === 'object') return city.name;

    const cityFromList = cities.find((item) => String(item.id) === String(city));
    return cityFromList?.name ?? String(city);
  };

  const upsertWarehouseTemplate = (template: WarehouseTemplate) => {
    const templateId = getWarehouseTemplateId(template);

    setWarehouseTemplates((current) => {
      if (!templateId) return [template, ...current];

      const exists = current.some((item) => getWarehouseTemplateId(item) === templateId);
      if (!exists) return [template, ...current];

      return current.map((item) => (getWarehouseTemplateId(item) === templateId ? template : item));
    });
  };

  const handleSelectWarehouseTemplate = (template: WarehouseTemplate) => {
    setWarehouseForm(createWarehouseTemplateFormState(template, cities));
    setWarehouseError(null);
    setWarehouseSuccess(null);
  };

  const handleLogout = async () => {
    await authService.logout();
    navigate('/login');
  };

  const updateField = (field: keyof ProfileFormState, value: string) => {
    setForm((current) => ({ ...current, [field]: value }));
    setSuccess(null);
  };

  const handleProfileCityChange = (option: SingleValue<CitySelectOption>) => {
    updateField('city', option?.value ?? '');
  };

  const updateWarehouseField = (field: keyof WarehouseTemplateFormState, value: string) => {
    setWarehouseForm((current) => ({ ...current, [field]: value }));
    setWarehouseSuccess(null);
  };

  const handleWarehouseCityChange = (option: SingleValue<CitySelectOption>) => {
    updateWarehouseField('city', option?.value ?? '');
  };

  const buildWarehousePayload = (): WarehouseTemplatePayload | null => {
    if (!warehouseForm.name.trim()) {
      setWarehouseError('Укажите название склада.');
      return null;
    }

    if (!warehouseForm.city) {
      setWarehouseError('Выберите город склада.');
      return null;
    }

    if (!warehouseForm.address.trim()) {
      setWarehouseError('Укажите адрес склада.');
      return null;
    }

    return {
      name: warehouseForm.name.trim(),
      city: Number(warehouseForm.city),
      address: warehouseForm.address.trim(),
      map_url: warehouseForm.map_url.trim(),
    };
  };

  const handleCreateWarehouseTemplate = async () => {
    const payload = buildWarehousePayload();
    if (!payload) return;

    setWarehouseAction('create');
    setWarehouseError(null);
    setWarehouseSuccess(null);

    try {
      const template = await authService.createWarehouseTemplate(payload);
      const nextForm = createWarehouseTemplateFormState(template, cities, warehouseForm.id);
      setWarehouseForm(nextForm);
      upsertWarehouseTemplate(template);
      setWarehouseSuccess('Шаблон склада создан.');
    } catch (createError) {
      setWarehouseError(createError instanceof Error ? createError.message : 'Не удалось создать шаблон склада');
    } finally {
      setWarehouseAction(null);
    }
  };

  const handleUpdateWarehouseTemplate = async () => {
    const templateId = warehouseForm.id.trim();
    const payload = buildWarehousePayload();

    if (!templateId) {
      setWarehouseError('Выберите склад из списка или сначала создайте новый.');
      return;
    }

    if (!payload) return;

    setWarehouseAction('update');
    setWarehouseError(null);
    setWarehouseSuccess(null);

    try {
      const template = await authService.updateWarehouseTemplate(templateId, payload);
      setWarehouseForm(createWarehouseTemplateFormState(template, cities, templateId));
      upsertWarehouseTemplate(template);
      setWarehouseSuccess('Шаблон склада сохранен.');
    } catch (updateError) {
      setWarehouseError(updateError instanceof Error ? updateError.message : 'Не удалось сохранить шаблон склада');
    } finally {
      setWarehouseAction(null);
    }
  };

  const handleDeleteWarehouseTemplate = async () => {
    const templateId = warehouseForm.id.trim();

    if (!templateId) {
      setWarehouseError('Выберите склад из списка или сначала создайте новый.');
      return;
    }

    setWarehouseAction('delete');
    setWarehouseError(null);
    setWarehouseSuccess(null);

    try {
      await authService.deleteWarehouseTemplate(templateId);
      setWarehouseTemplates((current) => current.filter((item) => getWarehouseTemplateId(item) !== templateId));
      setWarehouseForm(emptyWarehouseTemplateForm);
      setWarehouseSuccess('Шаблон склада удален.');
    } catch (deleteError) {
      setWarehouseError(deleteError instanceof Error ? deleteError.message : 'Не удалось удалить шаблон склада');
    } finally {
      setWarehouseAction(null);
    }
  };

  const handleSave = async () => {
    const profileId = profile?.id ?? supplier?.id;

    if (!profileId) {
      setError('Не найден ID поставщика.');
      return;
    }

    if (!form.city) {
      setError('Выберите город.');
      return;
    }

    const payload: SupplierProfileUpdatePayload = {
      iin: form.iin,
      name: form.name,
      phone: form.phone,
      iik: form.iik,
      bik: form.bik,
      bank_name: form.bank_name,
      kbe: form.kbe,
      knp: form.knp,
      city: Number(form.city),
      address: form.address,
    };

    setIsSaving(true);
    setError(null);
    setSuccess(null);

    try {
      const updatedProfile = await authService.updateProfile(profileId, payload);
      setProfile(updatedProfile);
      setForm(createFormState(updatedProfile));
      localStorage.setItem('supplier', JSON.stringify(updatedProfile));
      setSuccess('Профиль сохранен.');
    } catch (saveError) {
      console.error('Ошибка при сохранении профиля:', saveError);
      setError(saveError instanceof Error ? saveError.message : 'Не удалось сохранить профиль');
    } finally {
      setIsSaving(false);
    }
  };

  const inputClassName = 'mt-2 block w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 outline-none transition-all focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20';
  const labelClassName = 'block text-sm font-semibold text-slate-700';

  return (
    <Layout>
      <div className="space-y-6 pb-16 lg:pb-0">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Настройки профиля</h1>
            <p className="mt-2 text-sm text-slate-500 font-medium">
              Данные поставщика, реквизиты и город работы
            </p>
          </div>
          <button
            onClick={handleSave}
            disabled={isSaving || isLoading}
            className="inline-flex items-center justify-center rounded-xl bg-orange-600 px-6 py-3 text-sm font-semibold text-white transition-all hover:bg-orange-700 active:scale-[0.98] disabled:opacity-60"
          >
            {isSaving ? 'Сохраняем...' : 'Сохранить изменения'}
          </button>
        </div>

        {error && (
          <div className="rounded-2xl border border-red-100 bg-red-50 p-4 text-sm font-medium text-red-700">
            {error}
          </div>
        )}

        {success && (
          <div className="rounded-2xl border border-green-100 bg-green-50 p-4 text-sm font-medium text-green-700">
            {success}
          </div>
        )}

        <section className="overflow-hidden rounded-2xl bg-white shadow-[0_2px_12px_-4px_rgba(0,0,0,0.08)] ring-1 ring-slate-200/50">
          <div className="border-b border-slate-100 px-6 py-5">
            <h2 className="text-lg font-semibold text-slate-900 tracking-tight">Аккаунт</h2>
            <p className="mt-1 text-sm text-slate-500">Email и технический ID не редактируются</p>
          </div>
          <div className="grid grid-cols-1 gap-5 px-6 py-5 md:grid-cols-3">
            <div>
              <p className="text-sm font-semibold text-slate-700">Email</p>
              <p className="mt-2 rounded-xl bg-slate-50 px-4 py-3 text-sm font-medium text-slate-900">
                {profile?.email || supplier?.email || '—'}
              </p>
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-700">ID поставщика</p>
              <p className="mt-2 rounded-xl bg-slate-50 px-4 py-3 font-mono text-sm font-medium text-slate-900">
                {profile?.id ?? supplier?.id ?? '—'}
              </p>
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-700">Город</p>
              <p className="mt-2 rounded-xl bg-slate-50 px-4 py-3 text-sm font-medium text-slate-900">
                {selectedCityName}
              </p>
            </div>
          </div>
        </section>

        <section className="overflow-hidden rounded-2xl bg-white shadow-[0_2px_12px_-4px_rgba(0,0,0,0.08)] ring-1 ring-slate-200/50">
          <div className="border-b border-slate-100 px-6 py-5">
            <h2 className="text-lg font-semibold text-slate-900 tracking-tight">Данные поставщика</h2>
            <p className="mt-1 text-sm text-slate-500">Информация для документов и связи</p>
          </div>

          {isLoading ? (
            <div className="flex min-h-64 items-center justify-center px-6 py-10">
              <div className="h-12 w-12 animate-spin rounded-full border-b-2 border-t-2 border-orange-500" />
            </div>
          ) : (
            <div className="space-y-6 px-6 py-6">
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                <label className={labelClassName}>
                  Название компании
                  <input
                    value={form.name}
                    onChange={(event) => updateField('name', event.target.value)}
                    className={inputClassName}
                  />
                </label>
                <label className={labelClassName}>
                  ИИН/БИН
                  <input
                    value={form.iin}
                    onChange={(event) => updateField('iin', event.target.value)}
                    className={inputClassName}
                  />
                </label>
                <label className={labelClassName}>
                  Телефон
                  <input
                    value={form.phone}
                    onChange={(event) => updateField('phone', event.target.value)}
                    className={inputClassName}
                  />
                </label>
                <label className={labelClassName}>
                  Город
                  <Select<CitySelectOption, false>
                    value={selectedProfileCityOption}
                    onChange={handleProfileCityChange}
                    options={cityOptions}
                    styles={citySelectStyles}
                    placeholder="Выберите город"
                    noOptionsMessage={() => 'Город не найден'}
                    isClearable
                    isSearchable
                  />
                </label>
              </div>

              <label className={labelClassName}>
                Адрес
                <input
                  value={form.address}
                  onChange={(event) => updateField('address', event.target.value)}
                  className={inputClassName}
                />
              </label>
            </div>
          )}
        </section>

        <section className="overflow-hidden rounded-2xl bg-white shadow-[0_2px_12px_-4px_rgba(0,0,0,0.08)] ring-1 ring-slate-200/50">
          <div className="border-b border-slate-100 px-6 py-5">
            <h2 className="text-lg font-semibold text-slate-900 tracking-tight">Банковские реквизиты</h2>
            <p className="mt-1 text-sm text-slate-500">ИИК, БИК, банк и платежные коды</p>
          </div>
          <div className="grid grid-cols-1 gap-5 px-6 py-6 md:grid-cols-2">
            <label className={labelClassName}>
              ИИК
              <input
                value={form.iik}
                onChange={(event) => updateField('iik', event.target.value)}
                className={inputClassName}
              />
            </label>
            <label className={labelClassName}>
              БИК
              <input
                value={form.bik}
                onChange={(event) => updateField('bik', event.target.value)}
                className={inputClassName}
              />
            </label>
            <label className={labelClassName}>
              Название банка
              <input
                value={form.bank_name}
                onChange={(event) => updateField('bank_name', event.target.value)}
                className={inputClassName}
              />
            </label>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <label className={labelClassName}>
                КБе
                <input
                  value={form.kbe}
                  onChange={(event) => updateField('kbe', event.target.value)}
                  className={inputClassName}
                />
              </label>
              <label className={labelClassName}>
                КНП
                <input
                  value={form.knp}
                  onChange={(event) => updateField('knp', event.target.value)}
                  className={inputClassName}
                />
              </label>
            </div>
          </div>
        </section>

        <section className="overflow-hidden rounded-2xl bg-white shadow-[0_2px_12px_-4px_rgba(0,0,0,0.08)] ring-1 ring-slate-200/50">
          <div className="border-b border-slate-100 px-6 py-5">
            <h2 className="text-lg font-semibold text-slate-900 tracking-tight">Шаблоны складов</h2>
            <p className="mt-1 text-sm text-slate-500">Адреса складов для быстрого заполнения отгрузок</p>
          </div>

          <div className="space-y-6 px-6 py-6">
            {warehouseError && (
              <div className="rounded-2xl border border-red-100 bg-red-50 p-4 text-sm font-medium text-red-700">
                {warehouseError}
              </div>
            )}

            {warehouseSuccess && (
              <div className="rounded-2xl border border-green-100 bg-green-50 p-4 text-sm font-medium text-green-700">
                {warehouseSuccess}
              </div>
            )}

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Список складов</h3>
                <p className="mt-1 text-sm text-slate-500">Выберите склад для редактирования</p>
              </div>
              <button
                onClick={() => {
                  setWarehouseForm(emptyWarehouseTemplateForm);
                  setWarehouseError(null);
                  setWarehouseSuccess(null);
                }}
                className="inline-flex min-h-[46px] items-center justify-center rounded-xl bg-slate-100 px-5 py-3 text-sm font-semibold text-slate-700 transition-all hover:bg-slate-200 active:scale-[0.98]"
              >
                Новый склад
              </button>
            </div>

            {isWarehouseLoading ? (
              <div className="flex min-h-32 items-center justify-center rounded-2xl bg-slate-50">
                <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-t-2 border-orange-500" />
              </div>
            ) : warehouseTemplates.length > 0 ? (
              <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                {warehouseTemplates.map((template, index) => {
                  const templateId = getWarehouseTemplateId(template);
                  const isSelected = templateId && templateId === warehouseForm.id;

                  return (
                    <button
                      key={templateId || `${template.name}-${index}`}
                      type="button"
                      onClick={() => handleSelectWarehouseTemplate(template)}
                      className={`rounded-2xl border p-4 text-left transition-all hover:border-orange-300 hover:bg-orange-50/40 ${
                        isSelected
                          ? 'border-orange-400 bg-orange-50 ring-2 ring-orange-500/10'
                          : 'border-slate-200 bg-white'
                      }`}
                    >
                      <span className="block text-sm font-semibold text-slate-900">
                        {template.name || 'Склад без названия'}
                      </span>
                      <span className="mt-2 block text-sm text-slate-600">{getTemplateCityName(template)}</span>
                      <span className="mt-1 block text-sm text-slate-500">{template.address || 'Адрес не указан'}</span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-5 py-6 text-sm text-slate-500">
                Складов пока нет.
              </div>
            )}

            <div className="border-t border-slate-100 pt-6">
              <h3 className="text-sm font-semibold text-slate-900">
                {warehouseForm.id ? 'Редактирование склада' : 'Новый склад'}
              </h3>
            </div>

            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              <label className={labelClassName}>
                Название склада
                <input
                  value={warehouseForm.name}
                  onChange={(event) => updateWarehouseField('name', event.target.value)}
                  placeholder="Основной склад"
                  className={inputClassName}
                />
              </label>
              <label className={labelClassName}>
                Город
                <Select<CitySelectOption, false>
                  value={selectedWarehouseCityOption}
                  onChange={handleWarehouseCityChange}
                  options={cityOptions}
                  styles={citySelectStyles}
                  placeholder="Выберите город"
                  noOptionsMessage={() => 'Город не найден'}
                  isClearable
                  isSearchable
                />
              </label>
            </div>

            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              <label className={labelClassName}>
                Адрес склада
                <input
                  value={warehouseForm.address}
                  onChange={(event) => updateWarehouseField('address', event.target.value)}
                  placeholder="Улица, дом, ориентир"
                  className={inputClassName}
                />
              </label>
              <label className={labelClassName}>
                Ссылка на карту
                <input
                  value={warehouseForm.map_url}
                  onChange={(event) => updateWarehouseField('map_url', event.target.value)}
                  placeholder="https://..."
                  className={inputClassName}
                />
              </label>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <button
                onClick={warehouseForm.id ? handleUpdateWarehouseTemplate : handleCreateWarehouseTemplate}
                disabled={warehouseAction === 'create' || warehouseAction === 'update'}
                className="inline-flex items-center justify-center rounded-xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white transition-all hover:bg-slate-800 active:scale-[0.98] disabled:opacity-60"
              >
                {warehouseAction === 'create'
                  ? 'Создаем...'
                  : warehouseAction === 'update'
                    ? 'Сохраняем...'
                    : warehouseForm.id
                      ? 'Сохранить склад'
                      : 'Создать склад'}
              </button>
              {warehouseForm.id && (
                <button
                  onClick={handleDeleteWarehouseTemplate}
                  disabled={warehouseAction === 'delete'}
                  className="inline-flex items-center justify-center rounded-xl bg-red-50 px-5 py-3 text-sm font-semibold text-red-600 transition-all hover:bg-red-100 active:scale-[0.98] disabled:opacity-60"
                >
                  {warehouseAction === 'delete' ? 'Удаляем...' : 'Удалить склад'}
                </button>
              )}
            </div>
          </div>
        </section>

        <section className="overflow-hidden rounded-2xl bg-white shadow-[0_2px_12px_-4px_rgba(0,0,0,0.08)] ring-1 ring-slate-200/50">
          <div className="border-b border-slate-100 px-6 py-5">
            <h2 className="text-lg font-semibold text-slate-900 tracking-tight">Сессия и безопасность</h2>
            <p className="mt-1 text-sm text-slate-500">Управление текущей сессией</p>
          </div>
          <div className="flex flex-col gap-4 px-6 py-6 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-slate-600">
              Если вы пользуетесь общим устройством, не забывайте выходить из аккаунта после завершения работы.
            </p>
            <button
              onClick={handleLogout}
              className="inline-flex items-center justify-center rounded-xl bg-red-50 px-5 py-2.5 text-sm font-medium text-red-600 transition-all hover:bg-red-100 active:scale-[0.98]"
            >
              <ArrowRightOnRectangleIcon className="mr-2 h-5 w-5" />
              <span>Выйти из системы</span>
            </button>
          </div>
        </section>
      </div>
      {(profile?.id || supplier?.id) && <FactoryMediaEditor vendorId={(profile?.id || supplier?.id)!} />}
    </Layout>
  );
};

export default ProfilePage;
