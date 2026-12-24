import { useEffect, useRef, useState } from 'react'
import { Check, X } from 'lucide-react'
import { t } from './i18n'
import { useModal } from './modal'
import { askConfirm } from './confirm'
import { ALLERGENS } from '../data/types'
import { Checks, Choice, Field } from './fields'
import { ALLERGEN } from './labels'
import { EMPTY_PRODUCT, newId, productDraft, readProduct, type OwnProduct, type ProductDraft } from './own'

interface Props {
  /** `null`: a new product. */
  product: OwnProduct | null
  onSave: (product: OwnProduct) => void
  onClose: () => void
}

const ALLERGEN_OPTIONS = ALLERGENS.map((a) => [a, ALLERGEN[a]] as const)

/** Opens when mounted. On closing it fades out, then the focus returns to the opening control. */
export function ProductDialog({ product, onSave, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const start = product ? productDraft(product) : EMPTY_PRODUCT
  const [draft, setDraft] = useState<ProductDraft>(start)
  const [submitted, setSubmitted] = useState(false)
  const close = useModal(ref, onClose)
  const live = useRef(true)
  const asking = useRef(false)
  useEffect(() => {
    live.current = true
    return () => { live.current = false }
  }, [])

  const read = readProduct(draft, product?.id ?? '')
  const errors = submitted && !read.ok ? read.errors : {}
  const set = <K extends keyof ProductDraft>(key: K) => (value: ProductDraft[K]) => setDraft((d) => ({ ...d, [key]: value }))
  const typed = (key: 'name' | 'kcal' | 'protein' | 'fat' | 'carbs' | 'price' | 'packGrams') => ({
    value: draft[key], error: errors[key], inputMode: (key === 'name' ? 'text' : 'decimal') as 'text' | 'decimal',
    onChange: (e: { target: { value: string } }) => set(key)(e.target.value),
  })
  const dirty = () => JSON.stringify(draft) !== JSON.stringify(start)
  const mayLeave = async () => {
    if (!dirty()) {
      ref.current?.close()
      return
    }
    if (asking.current) return
    asking.current = true
    const ok = await askConfirm({ text: t('Закрыть без сохранения? Введённое пропадёт.'), yes: t('Не сохранять'), danger: true })
    asking.current = false
    if (!ok || !live.current) return
    const dialog = ref.current
    if (dialog?.isConnected && dialog.open) dialog.close()
  }

  return (
    <dialog ref={ref} className="product" aria-labelledby="product-title" onClose={close}
      onCancel={(e) => {
        if (!dirty()) return
        e.preventDefault()
        void mayLeave()
      }}
      onKeyDown={(e) => {
        if (e.key !== 'Escape' || !dirty()) return
        e.preventDefault()
        e.stopPropagation()
        void mayLeave()
      }}>
      <div className="grab" aria-hidden="true" />
      <form noValidate onSubmit={(e) => {
        e.preventDefault()
        setSubmitted(true)
        if (read.ok) {
          onSave({ ...read.value, id: product?.id ?? newId() })
          ref.current?.close()
        } else requestAnimationFrame(() => ref.current?.querySelector<HTMLElement>('[aria-invalid]')?.focus())
      }}>
        <h2 id="product-title">{product ? t('Изменить продукт') : t('Новый продукт')}</h2>
        <Field label={t('Название')} {...typed('name')} />
        <fieldset>
          <legend>{t('На 100 г сырого продукта')}</legend>
          <div className="fields">
            <Field label={t('Калории')} unit={t('ккал')} {...typed('kcal')} />
            <Field label={t('Белки')} unit={t('г')} {...typed('protein')} />
            <Field label={t('Жиры')} unit={t('г')} {...typed('fat')} />
            <Field label={t('Углеводы')} unit={t('г')} {...typed('carbs')} />
          </div>
        </fieldset>
        <Choice name="place" legend={t('Где покупаете')} value={draft.place} error={errors.place} onChange={set('place')}
          options={[['store', t('Магазин')], ['market', t('Рынок')]]} />
        <Choice name="buyBy" legend={t('Как продаётся')} value={draft.buyBy} error={errors.buyBy} onChange={set('buyBy')}
          options={[['pack', t('Пачкой')], ['weight', t('На вес')]]} />
        <div className="fields">
          <Field label={t('Цена')} unit={draft.buyBy === 'weight' ? t('₽ за кг') : t('₽ за пачку')} {...typed('price')} />
          {draft.buyBy !== 'weight' && <Field label={t('Вес пачки')} unit={t('г')} {...typed('packGrams')} />}
        </div>
        <Checks name="contains" legend={t('Аллергены в составе')} value={draft.allergens} error={errors.allergens} onChange={set('allergens')} options={ALLERGEN_OPTIONS} />
        <Checks legend={t('Может содержать следы')} value={draft.mayContain} onChange={set('mayContain')} options={ALLERGEN_OPTIONS}
          hint={t('Проверьте состав на упаковке. Следы считаются так же строго, как сам аллерген.')} />
        <Checks legend={t('Если ничего из списка нет')} value={draft.noAllergens ? ['none'] : []} onChange={(v) => set('noAllergens')(v.length > 0)}
          options={[['none', t('Аллергенов нет')]]} />
        <Choice name="productLactose" legend={t('Лактоза')} value={draft.lactose} error={errors.lactose} onChange={set('lactose')}
          options={[['none', t('Нет')], ['low', t('Немного')], ['yes', t('Есть')]]} />
        <Choice name="origin" legend={t('Состав')} value={draft.origin} onChange={set('origin')}
          options={[['plant', t('Растительный')], ['animal', t('Молоко, яйца или мёд')], ['meat', t('Мясо или рыба')]]}
          hint={t('Нужно для вегетарианского и веганского питания. Пока не отмечено, продукт в такое меню не попадёт.')} />
        {submitted && !read.ok && <p className="warn" role="alert">{t('Исправьте отмеченные поля.')}</p>}
        <div className="actions">
          <button type="submit" className="go"><Check className="bi" aria-hidden="true" />{t('Сохранить продукт')}</button>
          <button type="button" className="textbtn" onClick={() => { void mayLeave() }}><X className="bi" aria-hidden="true" />{t('Отмена')}</button>
        </div>
      </form>
    </dialog>
  )
}
