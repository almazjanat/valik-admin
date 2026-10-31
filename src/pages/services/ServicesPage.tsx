import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pencil, Plus, Trash2, Wrench } from 'lucide-react';
import toast from 'react-hot-toast';
import Layout from '../../components/layout/Layout';
import categoryService from '../../features/attributes/api/categoryService';
import { serviceService } from '../../features/services/serviceService';
import type { Category, SubCategory } from '../../types/attribute';
import type { ServiceListing, ServiceListingPayload } from '../../types/service';

const emptyForm: ServiceListingPayload = {
  name: '', description: '', sub_category: 0, price_from: '', phone: '', active: true,
};

export default function ServicesPage() {
  const [items, setItems] = useState<ServiceListing[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [subcategories, setSubcategories] = useState<SubCategory[]>([]);
  const [form, setForm] = useState<ServiceListingPayload>(emptyForm);
  const [categoryId, setCategoryId] = useState(0);
  const [editing, setEditing] = useState<ServiceListing | null>(null);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [services, categoryResult, subs] = await Promise.all([
        serviceService.mine(),
        categoryService.getCategories({ limit: 1000, kind: 'service' }),
        categoryService.getSubCategoriesByKind('service'),
      ]);
      setItems(services);
      setCategories(categoryResult.categories);
      setSubcategories(subs);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Не удалось загрузить услуги');
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);
  const availableSubs = useMemo(() => subcategories.filter((s) => s.category === categoryId), [subcategories, categoryId]);

  const startCreate = () => {
    setEditing(null); setForm(emptyForm); setCategoryId(0); setOpen(true);
  };
  const startEdit = (item: ServiceListing) => {
    setEditing(item);
    setCategoryId(item.category?.id || item.sub_category_detail?.category || 0);
    setForm({
      name: item.name, description: item.description || '', sub_category: item.sub_category,
      price_from: item.price_from || '', phone: item.phone, active: item.active,
    });
    setOpen(true);
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!form.sub_category) return toast.error('Выберите подкатегорию услуги');
    setSaving(true);
    try {
      if (editing) await serviceService.update(editing.id, form);
      else await serviceService.create(form);
      toast.success(editing ? 'Объявление обновлено' : 'Объявление опубликовано');
      setOpen(false); await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Не удалось сохранить объявление');
    } finally { setSaving(false); }
  };

  const remove = async (id: number) => {
    if (!window.confirm('Удалить это объявление?')) return;
    try { await serviceService.remove(id); setItems((current) => current.filter((item) => item.id !== id)); }
    catch { toast.error('Не удалось удалить объявление'); }
  };

  return <Layout><div className="space-y-6 pb-20">
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div><h1 className="text-3xl font-bold text-slate-900">Услуги</h1><p className="mt-1 text-slate-500">Объявления с прямым номером телефона</p></div>
      <button onClick={startCreate} className="inline-flex items-center justify-center gap-2 rounded-xl bg-orange-600 px-5 py-3 font-semibold text-white hover:bg-orange-700"><Plus size={20}/>Добавить услугу</button>
    </div>
    {loading ? <p className="py-16 text-center text-slate-500">Загрузка...</p> : items.length === 0 ?
      <div className="rounded-2xl border border-dashed border-slate-300 p-16 text-center"><Wrench className="mx-auto mb-4 text-slate-400" size={42}/><p className="font-semibold">Объявлений пока нет</p></div> :
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">{items.map((item) => <article key={item.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="h-44 bg-slate-100">{item.image ? <img src={item.image} alt={item.name} className="h-full w-full object-cover"/> : <Wrench className="m-auto h-full text-slate-300" size={48}/>}</div>
        <div className="space-y-3 p-5"><div className="flex justify-between gap-3"><h2 className="font-bold text-slate-900">{item.name}</h2><span className={item.active ? 'text-emerald-600' : 'text-slate-400'}>{item.active ? 'Активно' : 'Скрыто'}</span></div>
          <p className="line-clamp-2 text-sm text-slate-500">{item.description || 'Без описания'}</p><p className="font-semibold">{item.price_from ? `от ${Number(item.price_from).toLocaleString()} ₸` : 'Цена договорная'}</p><p className="text-sm">{item.phone}</p>
          <div className="flex gap-2 pt-2"><button onClick={() => startEdit(item)} className="flex flex-1 items-center justify-center gap-2 rounded-lg border px-3 py-2"><Pencil size={16}/>Изменить</button><button onClick={() => void remove(item.id)} className="rounded-lg border px-3 text-red-600"><Trash2 size={17}/></button></div>
        </div></article>)}</div>}
    {open && <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/50 p-4"><form onSubmit={submit} className="max-h-[90vh] w-full max-w-2xl space-y-4 overflow-y-auto rounded-2xl bg-white p-6">
      <h2 className="text-2xl font-bold">{editing ? 'Редактировать услугу' : 'Новое объявление'}</h2>
      <input required placeholder="Название услуги" value={form.name} onChange={(e) => setForm({...form, name:e.target.value})} className="w-full rounded-xl border p-3"/>
      <textarea placeholder="Описание" rows={4} value={form.description} onChange={(e) => setForm({...form, description:e.target.value})} className="w-full rounded-xl border p-3"/>
      <div className="grid gap-4 sm:grid-cols-2"><select required value={categoryId} onChange={(e) => {setCategoryId(Number(e.target.value)); setForm({...form, sub_category:0});}} className="rounded-xl border p-3"><option value={0}>Категория услуги</option>{categories.map((c)=><option key={c.id} value={c.id}>{c.name}</option>)}</select>
      <select required value={form.sub_category} onChange={(e)=>setForm({...form,sub_category:Number(e.target.value)})} className="rounded-xl border p-3"><option value={0}>Подкатегория</option>{availableSubs.map((s)=><option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
      <div className="grid gap-4 sm:grid-cols-2"><input required placeholder="Телефон" value={form.phone} onChange={(e)=>setForm({...form,phone:e.target.value})} className="rounded-xl border p-3"/><input type="number" min="0" placeholder="Цена от, ₸" value={form.price_from} onChange={(e)=>setForm({...form,price_from:e.target.value})} className="rounded-xl border p-3"/></div>
      <label className="block text-sm font-medium">Фото<input type="file" accept="image/*" onChange={(e)=>setForm({...form,image:e.target.files?.[0]})} className="mt-2 block w-full"/></label>
      <label className="flex items-center gap-2"><input type="checkbox" checked={form.active} onChange={(e)=>setForm({...form,active:e.target.checked})}/>Показывать объявление</label>
      <div className="flex justify-end gap-3"><button type="button" onClick={()=>setOpen(false)} className="rounded-xl border px-5 py-3">Отмена</button><button disabled={saving} className="rounded-xl bg-orange-600 px-5 py-3 font-semibold text-white">{saving?'Сохранение...':'Сохранить'}</button></div>
    </form></div>}
  </div></Layout>;
}
