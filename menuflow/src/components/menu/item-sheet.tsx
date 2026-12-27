'use client';
import { useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { ALLERGENS, TAGS } from '@/lib/allergens';
import type { Lang } from '@/lib/langs';
import { mediaUrl } from '@/lib/media';
import type { SnapItem } from '@/lib/menu';
import type { Strings } from '@/lib/ui-strings';

export type Pick = { choices: string[]; quantity: number; note: string };

export function ItemDetail({ item, lang, t, price, soldOut, showAllergens, onAdd }: {
  item: SnapItem; lang: Lang; t: Strings; price: (c: number) => string; soldOut: boolean; showAllergens: boolean; onAdd: ((p: Pick) => void) | null;
}) {
  const tr = item.i18n[lang];
  const [choices, setChoices] = useState<string[]>(() => item.options.filter((g) => g.required && g.type === 'single').map((g) => g.choices[0].id));
  const [quantity, setQuantity] = useState(1);
  const [note, setNote] = useState('');
  const delta = item.options.flatMap((g) => g.choices).filter((c) => choices.includes(c.id)).reduce((s, c) => s + c.delta_cents, 0);
  const missing = item.options.some((g) => g.required && !g.choices.some((c) => choices.includes(c.id)));
  const label = (id: string, original: string) => tr?.options[id] || original;
  const ingredients = tr?.ingredients || item.ingredients, noteText = tr?.note || item.note;
  return (
    <>
      {item.photo && <img className="m-sheet-ph" src={mediaUrl(item.photo)} alt="" />}
      <div className="m-sheet-b">
        <h2>{tr?.name || item.name}</h2>
        <p style={{ fontWeight: 700, marginTop: '.35rem' }}>{item.price != null && price(item.price)}{item.price_note && ` ${item.price_note}`}</p>
        {(tr?.description || item.description) && <p style={{ marginTop: '.8rem' }}>{tr?.description || item.description}</p>}
        {ingredients && <><h3>{t.ingredients}</h3><p className="m-soft">{ingredients}</p></>}
        {item.tags.length > 0 && <p style={{ marginTop: '1rem' }}>{item.tags.map((x) => TAGS[x]?.[lang]).filter(Boolean).join(', ')}</p>}
        {showAllergens && item.allergens.length > 0 && <><h3>{t.allergens}</h3><p className="m-soft">{item.allergens.map((a) => ALLERGENS[a]?.[lang] ?? a).join(', ')}</p></>}
        {noteText && <p className="m-soft" style={{ marginTop: '1rem' }}>{noteText}</p>}
        {item.options.map((g) => (
          <fieldset key={g.id}>
            <h3>{label(g.id, g.name)}<small>{g.required ? t.required : t.optional}</small></h3>
            {g.choices.map((c) => (
              <label key={c.id} className="m-opt">
                <input type={g.type === 'single' ? 'radio' : 'checkbox'} name={g.id} disabled={!onAdd} checked={choices.includes(c.id)}
                  onClick={() => { if (g.type === 'single' && !g.required && choices.includes(c.id)) setChoices(choices.filter((x) => x !== c.id)); }}
                  onChange={(e) => setChoices(g.type === 'single' ? [...choices.filter((x) => !g.choices.some((y) => y.id === x)), c.id] : e.target.checked ? [...choices, c.id] : choices.filter((x) => x !== c.id))} />
                <span>{label(c.id, c.name)}</span>{c.delta_cents !== 0 && <span className="m-soft">{c.delta_cents > 0 ? '+' : '−'}{price(Math.abs(c.delta_cents))}</span>}
              </label>
            ))}
          </fieldset>
        ))}
        {onAdd && !soldOut && <label style={{ display: 'block', marginTop: '1.25rem' }}><b>{t.note}</b><input className="m-input" value={note} maxLength={200} placeholder={t.notePlaceholder} onChange={(e) => setNote(e.target.value)} /></label>}
        <p className="m-soft" style={{ marginTop: '1.25rem', fontSize: '.95rem' }}>{t.allergensAsk}</p>
      </div>
      {(onAdd || soldOut) && (
        <div className="m-act">
          {soldOut ? <button className="m-btn" disabled>{t.soldOut}</button> : <>
            <div className="m-qty"><button aria-label="−1" disabled={quantity <= 1} onClick={() => setQuantity(quantity - 1)}><Minus size={18} /></button><b aria-live="polite">{quantity}</b><button aria-label="+1" disabled={quantity >= 20} onClick={() => setQuantity(quantity + 1)}><Plus size={18} /></button></div>
            <button className="m-btn" disabled={missing} onClick={() => onAdd!({ choices, quantity, note: note.trim() })}>{t.add} {price(((item.price ?? 0) + delta) * quantity)}</button></>}
        </div>
      )}
    </>
  );
}
