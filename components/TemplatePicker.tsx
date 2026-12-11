import { formatFiat } from '@/lib/format';
import type { PublicTemplate } from '@/lib/types';

export default function TemplatePicker({
  templates,
  selected,
  onPick,
}: {
  templates: PublicTemplate[];
  selected: string | null;
  onPick: (t: PublicTemplate) => void;
}) {
  return (
    <div className="templates-pick">
      <p className="label">Start from a template</p>
      <div className="chips" role="group" aria-label="Templates">
        {templates.map((t) => {
          const on = selected === t.id;
          return (
            <button
              key={t.id}
              type="button"
              className={`chip${on ? ' on' : ''}`}
              aria-pressed={on}
              onClick={() => onPick(t)}
              title={t.description}
            >
              <span className="chip-t">{t.description}</span>
              <span className="chip-v">{formatFiat(t.fiatAmount, t.currency)}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
