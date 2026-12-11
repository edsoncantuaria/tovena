import { useState, type FormEvent, type ReactNode } from 'react';
import { BrandLogo, ChannelIcon, InfoIcon, SendIcon } from '../components/Icons.js';
import { t, type Locale } from '../i18n/messages.js';

interface LandingPageProps {
  locale: Locale;
  onLocaleChange: (loc: Locale) => void;
  navigate: (path: string) => void;
  isAuthenticated: boolean;
}

interface DemoMsg {
  id: string;
  sender: 'lead' | 'pronto';
  text: string;
  time: string;
  source?: { title: string; excerpt: string };
  latency?: string;
}

const INITIAL_MSGS: DemoMsg[] = [
  { id: 'm1', sender: 'lead', text: 'Oi! Quanto custa o plano de 8 aulas?', time: '09:41' },
  {
    id: 'm2',
    sender: 'pronto',
    text: 'O Plano Ritmo fica em R$ 420/mês — são 8 aulas por mês com horário fixo. A avaliação postural inicial é gratuita para alunos novos. Quer reservar uma aula experimental?',
    time: '09:41',
    source: {
      title: 'Catálogo — Planos',
      excerpt: '“Plano Ritmo — 8 aulas/mês, horário fixo — R$ 420/mês.” (demonstração)',
    },
    latency: 'respondeu em 2,4 s · com fonte',
  },
];

export function LandingPage({
  locale,
  onLocaleChange,
  navigate,
  isAuthenticated,
}: LandingPageProps): ReactNode {
  const [msgs, setMsgs] = useState<DemoMsg[]>(INITIAL_MSGS);
  const [input, setInput] = useState('');
  const [openSource, setOpenSource] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const go = (path: string) => (e: React.MouseEvent) => {
    e.preventDefault();
    navigate(path);
  };

  async function sendDemoQuestion(question: string): Promise<void> {
    const text = question.trim();
    if (!text || sending) return;
    setSending(true);
    const nowTime = new Date().toTimeString().slice(0, 5);
    const userMsg: DemoMsg = { id: `u_${Date.now()}`, sender: 'lead', text, time: nowTime };
    setMsgs((prev) => [...prev, userMsg]);
    setInput('');

    try {
      const res = await fetch('/api/channels/public/widget/estudio-vento/message', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ senderName: 'Visitante', senderContact: 'landing-demo', text }),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          reply: string | null;
          citation: { docTitle: string; anchor: string; excerpt: string } | null;
          latencyMs: number;
        };
        setMsgs((prev) => [
          ...prev,
          {
            id: `p_${Date.now()}`,
            sender: 'pronto',
            text: data.reply ?? 'Mensagem recebida pelo time.',
            time: nowTime,
            source: data.citation
              ? { title: `${data.citation.docTitle} · #${data.citation.anchor}`, excerpt: data.citation.excerpt }
              : undefined,
            latency: `respondeu em ${(Math.max(200, data.latencyMs) / 1000).toFixed(1)} s`,
          },
        ]);
        return;
      }
    } catch {
      // Fallback to local demonstration reply when seed is absent
    } finally {
      setSending(false);
    }

    const fallback = text.toLowerCase().includes('agend')
      ? 'Temos horários livres amanhã às 09:00, 10:30 e 14:00. Qual fica melhor para você?'
      : 'Não encontrei essa informação confirmada no catálogo. Passei a conversa para o time responder com segurança.';
    setMsgs((prev) => [
      ...prev,
      { id: `f_${Date.now()}`, sender: 'pronto', text: fallback, time: nowTime },
    ]);
  }

  function handleSubmit(e: FormEvent): void {
    e.preventDefault();
    void sendDemoQuestion(input);
  }

  return (
    <div className="landing">
      <header className="barra">
        <div className="barra-dentro">
          <a className="marca" href="/" onClick={go('/')}>
            <BrandLogo />
            Pronto
          </a>
          <nav className="palavras" aria-label="Seções da página">
            <a className="palavra" href="#demo">{t(locale, 'nav.demo')}</a>
            <a className="palavra" href="#canais">{t(locale, 'nav.channels')}</a>
            <a className="palavra" href="#como">{t(locale, 'nav.how')}</a>
            <a className="palavra" href="#planos">{t(locale, 'nav.plans')}</a>
            <a className="palavra" href="#perguntas">{t(locale, 'nav.faq')}</a>
          </nav>
          <div className="barra-fim">
            <select
              className="lang-select"
              aria-label="Idioma"
              value={locale}
              onChange={(e) => onLocaleChange(e.target.value as Locale)}
            >
              <option value="pt-BR">PT</option>
              <option value="en">EN</option>
              <option value="es">ES</option>
            </select>
            {isAuthenticated ? (
              <a className="btn btn-primario" href="/painel" onClick={go('/painel')}>
                {t(locale, 'nav.funnel')}
              </a>
            ) : (
              <>
                <a className="btn btn-fantasma" href="/entrar" onClick={go('/entrar')}>
                  {t(locale, 'nav.login')}
                </a>
                <a className="btn btn-primario" href="/cadastro" onClick={go('/cadastro')}>
                  {t(locale, 'nav.signup')}
                </a>
              </>
            )}
          </div>
        </div>
      </header>

      <main>
        <section className="pautado" style={{ maxWidth: 'none', borderBottom: '1.5px dashed var(--traco)' }}>
          <div className="hero" style={{ maxWidth: 1180, margin: '0 auto' }}>
            <div>
              <h1>{t(locale, 'hero.title')}</h1>
              <p className="sub-hero">{t(locale, 'hero.sub')}</p>
              <div className="hero-acoes">
                <a className="btn btn-primario" href="/cadastro" onClick={go('/cadastro')}>
                  {t(locale, 'hero.cta.primary')}
                </a>
                <a className="btn btn-contorno" href="/entrar" onClick={go('/entrar')}>
                  {t(locale, 'hero.cta.secondary')}
                </a>
              </div>
            </div>

            <div className="widget ima" id="demo">
              <div className="widget-cab">
                <span style={{ width: 9, height: 9, borderRadius: '50%', background: 'var(--ok)' }} aria-hidden="true" />
                <div>
                  <div style={{ fontWeight: 800, fontSize: '0.9375rem' }}>Pronto · Estúdio Vento</div>
                  <div style={{ fontSize: 'var(--micro)', color: 'var(--tinta-2)' }}>responde agora · demonstração</div>
                </div>
                <span className="pino" style={{ marginLeft: 'auto', ['--cor-do-pino' as string]: 'var(--canal-widget)' }}>
                  <ChannelIcon kind="widget" />
                  widget
                </span>
              </div>

              <div className="widget-fio">
                {msgs.map((m) => (
                  <div key={m.id} className={`msg ${m.sender === 'lead' ? 'msg-lead' : 'msg-pronto'}`}>
                    <div>{m.text}</div>
                    {m.source && (
                      <div style={{ position: 'relative' }}>
                        <button
                          type="button"
                          className="fonte-chip"
                          onClick={() => setOpenSource(openSource === m.id ? null : m.id)}
                          aria-expanded={openSource === m.id}
                        >
                          Fonte: {m.source.title} <InfoIcon />
                        </button>
                        {openSource === m.id && (
                          <div className="popover-box" role="note">
                            <div className="popover-titulo">{m.source.title}</div>
                            <div>{m.source.excerpt}</div>
                          </div>
                        )}
                      </div>
                    )}
                    <time>
                      {m.time}
                      {m.latency ? ` · ${m.latency}` : ''}
                    </time>
                  </div>
                ))}
              </div>

              <div className="widget-rodape">
                <div className="cenarios-chips" role="group" aria-label="Perguntas de exemplo">
                  <button type="button" onClick={() => void sendDemoQuestion('Posso agendar amanhã de manhã?')}>
                    Posso agendar amanhã?
                  </button>
                  <button type="button" onClick={() => void sendDemoQuestion('Vocês têm aula de kendo?')}>
                    Vocês fazem kendo?
                  </button>
                </div>
                <form className="widget-form" style={{ display: 'flex', gap: 8 }} onSubmit={handleSubmit}>
                  <label className="invisivel" htmlFor="landing-pergunta">Escreva sua pergunta</label>
                  <input
                    id="landing-pergunta"
                    type="text"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder="Pergunte como um cliente…"
                  />
                  <button type="submit" className="btn btn-primario" aria-label="Enviar pergunta" disabled={sending}>
                    <SendIcon />
                  </button>
                </form>
              </div>
            </div>
          </div>
        </section>

        <section id="canais">
          <h2 style={{ fontSize: 'var(--h2)' }}>Um vendedor em todos os canais</h2>
          <span className="traco" />
          <div className="canais-faixa" style={{ marginTop: 28 }}>
            {[
              { kind: 'whatsapp', name: 'WhatsApp', desc: 'Conecta no número do negócio via WAHA ou Meta Cloud API.' },
              { kind: 'widget', name: 'Widget do site', desc: 'Uma linha de script no seu site, com a mesma base.' },
              { kind: 'instagram', name: 'Instagram', desc: 'DMs respondidas dentro da janela oficial da plataforma.' },
              { kind: 'telegram', name: 'Telegram', desc: 'Bot oficial do negócio com catálogo e agendamento.' },
              { kind: 'voz', name: 'Voz', desc: 'Conversa falada no widget e PWA com transcrição.' },
            ].map((ch) => (
              <div key={ch.kind} className="ima" style={{ padding: 20, display: 'grid', gap: 8 }}>
                <span className="pino" style={{ fontSize: 'var(--pequeno)', color: 'var(--tinta)' }}>
                  <ChannelIcon kind={ch.kind} />
                  {ch.name}
                </span>
                <p style={{ margin: 0, fontSize: 'var(--micro)', color: 'var(--tinta-2)' }}>{ch.desc}</p>
              </div>
            ))}
          </div>
        </section>

        <section id="como" style={{ borderTop: '1.5px dashed var(--traco)' }}>
          <h2 style={{ fontSize: 'var(--h2)' }}>Do zero ao primeiro lead em uma tarde</h2>
          <span className="traco" />
          <div className="grade-3" style={{ marginTop: 28 }}>
            <article>
              <h3>01 · Conecte os canais</h3>
              <p style={{ color: 'var(--tinta-2)' }}>WhatsApp, widget do site, Instagram, Telegram e voz em um único funil.</p>
            </article>
            <article>
              <h3>02 · Ensine o catálogo</h3>
              <p style={{ color: 'var(--tinta-2)' }}>Cadastre preços, horários e regras. Cada resposta cita exatamente a fonte.</p>
            </article>
            <article>
              <h3>03 · Acompanhe o quadro</h3>
              <p style={{ color: 'var(--tinta-2)' }}>O Pronto qualifica, agenda e chama seu time quando precisa de atendimento humano.</p>
            </article>
          </div>
        </section>

        <section id="planos" style={{ borderTop: '1.5px dashed var(--traco)' }}>
          <h2 style={{ fontSize: 'var(--h2)' }}>Planos por negócio</h2>
          <span className="traco" />
          <p style={{ color: 'var(--tinta-2)', marginTop: 12 }}>
            Pix à vista, metade agora e metade em 15 dias, ou pacote anual em até 12× sem juros.
          </p>
          <div className="planos" style={{ marginTop: 24 }}>
            {[
              { name: 'Base', price: 'R$ 97', items: ['2 canais', '200 conversas/mês', 'widget + WhatsApp'], primary: false },
              { name: 'Estúdio', price: 'R$ 197', items: ['4 canais', '600 conversas/mês', 'agendamento na agenda do negócio'], primary: true },
              { name: 'Rede', price: 'R$ 397', items: ['canais ilimitados + voz', '2.000 conversas/mês', 'fila prioritária no atendimento'], primary: false },
            ].map((p) => (
              <div key={p.name} className={`plano ima ${p.primary ? 'selecionado' : ''}`}>
                <span style={{ fontWeight: 800, fontSize: 'var(--pequeno)', color: 'var(--tinta-2)' }}>{p.name}</span>
                <span className="price" style={{ fontSize: 'var(--h3)', fontWeight: 800 }}>
                  {p.price}
                  <small style={{ fontSize: 'var(--pequeno)', fontWeight: 600, color: 'var(--tinta-2)' }}>/mês</small>
                </span>
                <ul>
                  {p.items.map((it) => <li key={it}>– {it}</li>)}
                </ul>
                <a className={`btn ${p.primary ? 'btn-primario' : 'btn-contorno'}`} href="/cadastro" onClick={go('/cadastro')}>
                  Começar pelo {p.name}
                </a>
              </div>
            ))}
          </div>
        </section>

        <section id="perguntas" style={{ borderTop: '1.5px dashed var(--traco)' }}>
          <h2 style={{ fontSize: 'var(--h2)' }}>Perguntas frequentes</h2>
          <span className="traco" />
          <div style={{ marginTop: 20, maxWidth: 740, display: 'grid', gap: 12 }}>
            <details className="ima" style={{ padding: '14px 18px' }}>
              <summary style={{ fontWeight: 700, cursor: 'pointer' }}>O Pronto inventa preço ou desconto?</summary>
              <p style={{ color: 'var(--tinta-2)', margin: '10px 0 0' }}>
                Não. Ele responde apenas com base nos documentos cadastrados e cita a fonte. Sem fonte confirmada, passa para o time.
              </p>
            </details>
            <details className="ima" style={{ padding: '14px 18px' }}>
              <summary style={{ fontWeight: 700, cursor: 'pointer' }}>Como funciona o pagamento?</summary>
              <p style={{ color: 'var(--tinta-2)', margin: '10px 0 0' }}>
                Você pode pagar o plano mensal no Pix ou metade agora e metade em 15 dias, ou escolher o pacote anual em até 12× sem juros.
              </p>
            </details>
          </div>
        </section>

        <section className="faixa-final sobre-tinta">
          <div className="faixa-dentro">
            <h2 style={{ fontSize: 'var(--h2)' }}>Nunca mais responda lead de quatro horas atrás.</h2>
            <p style={{ color: '#C9C6BC', maxWidth: '52ch', margin: 0 }}>
              Crie sua conta, conecte o primeiro canal e acompanhe cada conversa com fonte citada.
            </p>
            <div className="hero-acoes">
              <a className="btn btn-primario" href="/cadastro" onClick={go('/cadastro')}>Criar minha conta</a>
              <a className="btn btn-contorno" href="/entrar" onClick={go('/entrar')}>Entrar no painel</a>
            </div>
          </div>
        </section>
      </main>

      <footer className="rodape">
        <div className="rodape-dentro">
          <div>
            <a className="marca" href="/" onClick={go('/')}>
              <BrandLogo />
              Pronto
            </a>
            <p style={{ color: 'var(--tinta-2)', fontSize: 'var(--pequeno)', maxWidth: '46ch' }}>
              Vendedor com IA para o pequeno negócio. Produto de Edson Cantuaria —{' '}
              <a className="link" href="https://edsondev.com.br">edsondev.com.br</a>.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 24 }}>
            <a className="link" href="/entrar" onClick={go('/entrar')}>Entrar</a>
            <a className="link" href="/cadastro" onClick={go('/cadastro')}>Criar conta</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
