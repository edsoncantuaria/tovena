import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { INTL_LOCALE, useLocale, useT } from '../i18n/messages.js';

/** Seta de estado (fechado/aberto): gira só por transform, respeitando reduced-motion. */
export function SetaEstado({ aberto, className }: { aberto: boolean; className?: string }) {
  return (
    <ChevronDown
      className={`${className ?? ''} seta-estado`}
      data-aberto={aberto}
      size={14}
      strokeWidth={2}
      aria-hidden="true"
    />
  );
}

export interface OpcaoSeletor {
  value: string;
  label: string;
  /** Bandeira embutida (SVG local) mostrada no botao e na lista. */
  bandeira?: string;
}

/* Seletor proprio (botao + lista), sem o menu nativo do sistema. */
export function Seletor(props: {
  id?: string;
  label: string;
  value: string;
  options: OpcaoSeletor[];
  onChange: (value: string) => void;
  compact?: boolean;
}): ReactNode {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const boxRef = useRef<HTMLSpanElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const selected = props.options.find((o) => o.value === props.value) ?? props.options[0];

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent): void => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [open]);

  function openList(): void {
    setActive(
      Math.max(
        0,
        props.options.findIndex((o) => o.value === props.value),
      ),
    );
    setOpen(true);
  }
  function choose(i: number): void {
    const opt = props.options[i];
    if (opt) props.onChange(opt.value);
    setOpen(false);
    btnRef.current?.focus();
  }
  function onKey(e: KeyboardEvent): void {
    if (
      !open &&
      (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ')
    ) {
      e.preventDefault();
      openList();
      return;
    }
    if (!open) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      setOpen(false);
      btnRef.current?.focus();
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((a) => Math.min(props.options.length - 1, a + 1));
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => Math.max(0, a - 1));
    }
    if (e.key === 'Home') {
      e.preventDefault();
      setActive(0);
    }
    if (e.key === 'End') {
      e.preventDefault();
      setActive(props.options.length - 1);
    }
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      choose(active);
    }
    if (e.key === 'Tab') setOpen(false);
  }

  return (
    <span className={props.compact ? 'seletor seletor-compacto' : 'seletor'} ref={boxRef}>
      <button
        type="button"
        id={props.id}
        ref={btnRef}
        className="seletor-botao"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`${props.label}: ${selected?.label ?? ''}`}
        onClick={() => (open ? setOpen(false) : openList())}
        onKeyDown={onKey}
      >
        <span className="seletor-valor">
          {selected?.bandeira ? (
            <img className="seletor-bandeira" src={selected.bandeira} alt="" aria-hidden="true" />
          ) : (
            selected?.label
          )}
        </span>
        <SetaEstado aberto={open} className="seletor-seta" />
      </button>
      {open && (
        <span className="seletor-lista" role="listbox" aria-label={props.label}>
          {props.options.map((o, i) => (
            <button
              key={o.value}
              type="button"
              role="option"
              aria-selected={o.value === props.value}
              className={i === active ? 'seletor-opcao ativa' : 'seletor-opcao'}
              aria-label={o.bandeira ? o.label : undefined}
              onMouseEnter={() => setActive(i)}
              onClick={() => choose(i)}
            >
              <span className="seletor-opcao-rotulo">
                {o.bandeira ? (
                  <img className="seletor-bandeira" src={o.bandeira} alt="" aria-hidden="true" />
                ) : (
                  o.label
                )}
              </span>
              {o.value === props.value && <Check size={14} aria-hidden="true" />}
            </button>
          ))}
        </span>
      )}
    </span>
  );
}

/* Numero proprio: campo de texto numerico com botoes de passo, sem spinner nativo. */
export function Numero(props: {
  id: string;
  value: number;
  min: number;
  max: number;
  label: string;
  onChange: (value: number) => void;
}): ReactNode {
  const t = useT();
  const clamp = (n: number): number => Math.min(props.max, Math.max(props.min, n));
  return (
    <span className="numero">
      <button
        type="button"
        aria-label={`${t('common.decrease')} ${props.label}`}
        onClick={() => props.onChange(clamp(props.value - 1))}
      >
        −
      </button>
      <input
        id={props.id}
        type="text"
        inputMode="numeric"
        pattern="[0-9]*"
        className="tab"
        value={props.value}
        onChange={(e) => {
          const n = Number(e.target.value.replace(/[^0-9]/g, ''));
          if (Number.isFinite(n)) props.onChange(clamp(n || props.min));
        }}
      />
      <button
        type="button"
        aria-label={`${t('common.increase')} ${props.label}`}
        onClick={() => props.onChange(clamp(props.value + 1))}
      >
        +
      </button>
    </span>
  );
}

/* Foto da entidade: seletor de arquivo proprio com previa, sem o controle nativo visivel. */
export function FotoCampo(props: {
  label: string;
  value: string;
  nome: string;
  onChange: (value: string) => void;
}): ReactNode {
  const t = useT();
  const [erro, setErro] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const iniciais =
    props.nome
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase())
      .join('') || '?';
  return (
    <span className="foto-campo">
      <span className="foto-previa" aria-hidden="true">
        {props.value ? <img src={props.value} alt="" /> : <span>{iniciais}</span>}
      </span>
      <span className="foto-acoes">
        <button
          type="button"
          className="btn btn-contorno"
          onClick={() => inputRef.current?.click()}
        >
          {props.value ? t('common.photoChange') : t('common.photoAdd')}
        </button>
        {props.value && (
          <button type="button" className="btn btn-fantasma" onClick={() => props.onChange('')}>
            {t('common.photoRemove')}
          </button>
        )}
        <span className="ajuda">{erro || t('common.photoHelp')}</span>
      </span>
      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="invisivel"
        aria-label={props.label}
        tabIndex={-1}
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (!file) return;
          if (file.size > 240 * 1024) {
            setErro(t('common.photoTooBig'));
            return;
          }
          const reader = new FileReader();
          reader.onload = () => {
            setErro('');
            props.onChange(String(reader.result));
          };
          reader.readAsDataURL(file);
        }}
      />
    </span>
  );
}

export function AvatarLead(props: { nome: string; foto?: string }): ReactNode {
  const iniciais =
    props.nome
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase())
      .join('') || '?';
  return (
    <span className="avatar-lead" aria-hidden="true">
      {props.foto ? <img src={props.foto} alt="" /> : iniciais}
    </span>
  );
}

const pad = (n: number): string => String(n).padStart(2, '0');
export const isoDay = (d: Date): string =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/* Calendario proprio (sem o seletor de data do navegador): botao + grade do mes. */
export function DataCampo(props: {
  id?: string;
  label: string;
  value: string;
  min?: string;
  onChange: (value: string) => void;
}): ReactNode {
  const locale = useLocale();
  const intl = INTL_LOCALE[locale];
  const [open, setOpen] = useState(false);
  const initial = props.value ? new Date(`${props.value}T12:00:00`) : new Date();
  const [month, setMonth] = useState(new Date(initial.getFullYear(), initial.getMonth(), 1));
  const boxRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent): void => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: globalThis.KeyboardEvent): void => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const cells: Array<string | null> = [
    ...Array.from({ length: first.getDay() }, () => null),
    ...Array.from({ length: days }, (_, i) =>
      isoDay(new Date(month.getFullYear(), month.getMonth(), i + 1)),
    ),
  ];
  const weekdays = Array.from({ length: 7 }, (_, i) =>
    new Intl.DateTimeFormat(intl, { weekday: 'narrow' }).format(new Date(2026, 11, 6 + i)),
  );
  const shown = props.value
    ? new Intl.DateTimeFormat(intl, { dateStyle: 'medium' }).format(
        new Date(`${props.value}T12:00:00`),
      )
    : '—';
  const shift = (delta: number) =>
    setMonth(new Date(month.getFullYear(), month.getMonth() + delta, 1));

  return (
    <span className="seletor data-campo" ref={boxRef}>
      <button
        type="button"
        id={props.id}
        className="seletor-botao"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`${props.label}: ${shown}`}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="seletor-valor tab">{shown}</span>
        <SetaEstado aberto={open} className="seletor-seta" />
      </button>
      {open && (
        <span className="seletor-lista calendario" role="dialog" aria-label={props.label}>
          <span className="calendario-cab">
            <button
              type="button"
              className="btn btn-fantasma"
              aria-label="‹"
              onClick={() => shift(-1)}
            >
              ‹
            </button>
            <strong>
              {new Intl.DateTimeFormat(intl, { month: 'long', year: 'numeric' }).format(month)}
            </strong>
            <button
              type="button"
              className="btn btn-fantasma"
              aria-label="›"
              onClick={() => shift(1)}
            >
              ›
            </button>
          </span>
          <span className="calendario-grade" role="grid">
            {weekdays.map((w, i) => (
              <span key={i} className="calendario-dia-semana" aria-hidden="true">
                {w}
              </span>
            ))}
            {cells.map((iso, i) =>
              iso ? (
                <button
                  key={iso}
                  type="button"
                  className="calendario-dia tab"
                  aria-pressed={iso === props.value}
                  disabled={Boolean(props.min && iso < props.min)}
                  aria-label={new Intl.DateTimeFormat(intl, { dateStyle: 'full' }).format(
                    new Date(`${iso}T12:00:00`),
                  )}
                  onClick={() => {
                    props.onChange(iso);
                    setOpen(false);
                  }}
                >
                  {Number(iso.slice(8))}
                </button>
              ) : (
                <span key={`v${i}`} />
              ),
            )}
          </span>
        </span>
      )}
    </span>
  );
}
