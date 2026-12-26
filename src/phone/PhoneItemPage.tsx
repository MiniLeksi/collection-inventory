// One thing, all of it (spec P5, decision 110): a big picture (case and disc for a CD), the answer, every detail.
// There is nothing here that changes anything: no edit, no "I bought it", no delete. Those are on the laptop.
import { useEffect, useRef } from 'react';
import { pictureShape, type Item } from '../domain/item';
import { itemFacts } from './phoneModel';
import { PhoneThumb } from './PhoneParts';

interface Props {
  item: Item;
  onClose: () => void;
  /** "All of ...": to the page with the filter set. Left out for a thing that belongs to no larger set. */
  seeAll: { label: string; go: () => void } | undefined;
}

export function PhoneItemPage({ item, onClose, seeAll }: Props) {
  const page = itemFacts(item);
  const back = useRef<HTMLButtonElement>(null);
  useEffect(() => back.current?.focus(), []);
  return (
    <div className="ph-item" role="dialog" aria-modal="true" aria-label={page.title}>
      <div className="ph-item__bar">
        <button ref={back} type="button" className="ph-btn" onClick={onClose}>
          ← Back
        </button>
      </div>
      <div className="ph-item__scroll">
        <div className="ph-item__art">
          <PhoneThumb photo={page.photo} title={page.title} shape={pictureShape(item.type)} />
          {page.cd && <span className="ph-disc" aria-hidden="true" />}
        </div>
        <h2 className="ph-item__title">{page.title}</h2>
        {page.meta && <p className="ph-item__meta">{page.meta}</p>}
        <p className={`ph-answer ${page.have ? 'ph-answer--have' : 'ph-answer--miss'}`} role="status">
          {page.answer}
        </p>
        {seeAll && (
          <button type="button" className="ph-btn ph-seeall" onClick={seeAll.go}>
            {seeAll.label}
          </button>
        )}
        <dl className="ph-facts">
          {page.facts.map((fact) => (
            <div key={fact.label} className="ph-fact">
              <dt>{fact.label}</dt>
              <dd>{fact.value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}
