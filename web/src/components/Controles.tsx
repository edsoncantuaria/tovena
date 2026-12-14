import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { MorphIcon } from 'morphicons/react';

/** Seta de estado (fechado/aberto) com morph de mola; respeita reduced-motion do sistema. */
export function SetaEstado({ aberto, className }: { aberto: boolean; className?: string }) {
  return (
    <MorphIcon
      className={className}
      icon={aberto ? 'M6 15l6-6 6 6' : 'M6 9l6 6 6-6'}
      size={14}
      strokeWidth={2}
      reducedMotion="user"
      aria-hidden="true"
    />
  );
}

export interface OpcaoSeletor {
  value: string;
  label: string;
  /** Codigo curto mostrado no botao fechado (ex.: BR/EN/ES). */
  curto?: string;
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
          {selected?.bandeira && (
            <img className="seletor-bandeira" src={selected.bandeira} alt="" aria-hidden="true" />
          )}
          {selected?.curto ?? selected?.label}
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
              onMouseEnter={() => setActive(i)}
              onClick={() => choose(i)}
            >
              <span className="seletor-opcao-rotulo">
                {o.bandeira && (
                  <img className="seletor-bandeira" src={o.bandeira} alt="" aria-hidden="true" />
                )}
                {o.label}
              </span>
              {o.value === props.value && <span aria-hidden="true">✓</span>}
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
  const clamp = (n: number): number => Math.min(props.max, Math.max(props.min, n));
  return (
    <span className="numero">
      <button
        type="button"
        aria-label={`Diminuir ${props.label}`}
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
        aria-label={`Aumentar ${props.label}`}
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
          {props.value ? 'Trocar foto' : 'Adicionar foto'}
        </button>
        {props.value && (
          <button type="button" className="btn btn-fantasma" onClick={() => props.onChange('')}>
            Remover
          </button>
        )}
        <span className="ajuda">{erro || 'PNG, JPG ou WebP, até 240 KB. Opcional.'}</span>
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
            setErro('Foto acima de 240 KB. Escolha uma menor.');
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
