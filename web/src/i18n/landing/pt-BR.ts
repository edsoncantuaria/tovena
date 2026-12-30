import type { LandingCopy } from './types.js';

export const PT_BR: LandingCopy = {
  sectionsLabel: 'Seções da página',
  languageLabel: 'Idioma',
  nav: { demo: 'Prova', channels: 'Canais', funnel: 'Funil', plans: 'Planos', faq: 'Perguntas' },
  login: 'Entrar',
  signup: 'Criar conta',
  hero: {
    eyebrow: 'Vendedor com IA multicanal',
    lineA: 'O vendedor com IA',
    lineB: 'de quem vive de hora marcada.',
    sub: 'Responde no canal em que o cliente escreveu, cita a fonte de cada preço, reserva o horário e entrega a conversa ao time quando precisa de gente.',
    ctaPrimary: 'Ativar atendimento',
    ctaSecondary: 'Entrar',
    focusLead: 'Atende no',
    segmentsLabel: 'Para quem',
    segments: ['Clínicas', 'Estúdios', 'Oficinas', 'Escolas'],
    fanLabel: 'Fragmentos de conversa de exemplo, um por canal',
    inbox: 'Caixa de entrada',
    inboxCount: (n) => `${n} conversas`,
    fanExample: 'Exemplos ilustrativos',
    fan: [
      { kind: 'widget', name: 'Site', fragment: 'Tem horário na quinta de manhã?', time: '09:41' },
      {
        kind: 'whatsapp',
        name: 'WhatsApp',
        fragment: 'Quanto fica o plano de 8 aulas?',
        time: '10:02',
      },
      {
        kind: 'voz',
        name: 'Voz',
        fragment: 'Quero marcar uma avaliação para a semana que vem.',
        time: '10:15',
      },
      {
        kind: 'telegram',
        name: 'Telegram',
        fragment: 'Dá para remarcar para sábado?',
        time: '11:20',
      },
      {
        kind: 'instagram',
        name: 'Instagram',
        fragment: 'Vi o stories: ainda tem vaga na turma das 19h?',
        time: '12:48',
      },
    ],
  },
  demo: {
    title: 'Pergunte como um cliente',
    intro:
      'A resposta vem do catálogo de um negócio fictício, o Estúdio Vento, com a fonte citada. Sem fonte, nenhum preço é dito.',
    business: 'Tovena · Estúdio Vento',
    status: 'negócio fictício de demonstração',
    exampleBadge: 'Exemplo',
    exampleNote: 'Conversa ilustrativa. Não é um atendimento real.',
    liveNote: 'Daqui para baixo: respostas do serviço de demonstração.',
    question: 'Oi! Quanto custa o plano de 8 aulas?',
    answer:
      'O Plano Ritmo fica em R$ 420/mês: são 8 aulas por mês com horário fixo. A avaliação postural inicial é gratuita para alunos novos. Quer reservar uma aula experimental?',
    sourceTitle: 'Catálogo — Planos (exemplo)',
    sourceExcerpt: '“Plano Ritmo — 8 aulas/mês, horário fixo — R$ 420/mês.”',
    sourceLabel: 'Fonte',
    repliedIn: (s) => `respondeu em ${s}`,
    suggestions: ['Posso agendar amanhã?', 'Vocês fazem kendo?'],
    suggestionsLabel: 'Perguntas de exemplo',
    inputLabel: 'Escreva sua pergunta',
    placeholder: 'Pergunte como um cliente…',
    send: 'Enviar pergunta',
    unavailableBadge: 'Indisponível',
    unavailable:
      'A demonstração ao vivo não está respondendo agora. Nenhum horário, preço ou resposta foi gerado.',
    received: 'Mensagem recebida. O time responde esta conversa.',
    slotLabel: 'Horário reservado',
    slotBooked: 'Aula experimental · amanhã 09:00 (exemplo)',
    leadToken: 'Lead',
    stages: ['Nova', 'Em conversa', 'Agendada', 'Cliente'],
  },
  funnel: {
    eyebrow: 'Como funciona',
    title: 'Cada conversa tem lugar no funil',
    intro:
      'Contato novo, conversa, horário marcado, cliente ou perdida: a etapa é visível e muda com a conversa.',
    stages: [
      { name: 'Nova', line: 'Chegou por um canal e ganhou canal de origem.' },
      { name: 'Em conversa', line: 'O agente responde com fonte ou chama o time.' },
      { name: 'Agendada', line: 'Horário reservado sem conflito na agenda.' },
      { name: 'Cliente', line: 'Venda concluída e cobrança confirmada.' },
      { name: 'Perdida', line: 'Motivo registrado; pode ser retomada.' },
    ],
    sampleLeads: ['Beatriz N.', 'Thiago V.', 'Helena P.', 'Marcos O.'],
    rows: [
      {
        title: 'Funil',
        body: 'O time vê quem precisa de gente e assume a conversa sem perder o histórico.',
      },
      {
        title: 'Agenda',
        body: 'Marcar, remarcar e cancelar respeitam o expediente e os horários ocupados.',
      },
      {
        title: 'Cobrança',
        body: 'Plano pago só vira ativo quando o provedor confirma o pagamento por webhook assinado.',
      },
    ],
  },
  planHighlight: 'Mais escolhido',
  menuOpen: 'Abrir menu',
  menuClose: 'Fechar menu',
  channelsTitle: 'Cinco canais, um funil',
  channels: [
    {
      kind: 'whatsapp',
      name: 'WhatsApp',
      desc: 'No número do negócio, via WAHA ou Meta Cloud API.',
    },
    {
      kind: 'widget',
      name: 'Site',
      desc: 'Uma linha de script no site, com a mesma base de conhecimento.',
    },
    { kind: 'voz', name: 'Voz', desc: 'Conversa falada no widget, com transcrição.' },
    { kind: 'telegram', name: 'Telegram', desc: 'Bot do negócio com catálogo e agendamento.' },
    {
      kind: 'instagram',
      name: 'Instagram',
      desc: 'DMs respondidas dentro da janela oficial da plataforma.',
    },
  ],
  plansTitle: 'Planos por negócio',
  plansIntro:
    'Pix à vista, metade agora e metade em 15 dias, ou pacote anual em até 12× sem juros.',
  perMonth: '/mês',
  startWith: (plan) => `Começar pelo plano ${plan}`,
  faqTitle: 'Perguntas frequentes',
  faq: [
    {
      q: 'O Tovena inventa preço ou desconto?',
      a: 'Não. A resposta vem dos documentos cadastrados e cita a fonte. Sem fonte confirmada, a conversa passa para o time.',
    },
    {
      q: 'Como funciona o pagamento do plano?',
      a: 'Plano mensal no Pix, ou metade agora e metade em 15 dias; no pacote anual, até 12× sem juros. O plano só muda quando o provedor confirma.',
    },
    {
      q: 'Quando uma conversa vai para uma pessoa?',
      a: 'Quando o cliente pede atendimento humano, pede desconto fora da tabela ou quando falta fonte para responder. O time assume e devolve ao agente quando quiser.',
    },
    {
      q: 'Os dados podem ser levados embora?',
      a: 'Sim. Leads, conversas e faturas saem em CSV e a conta inteira sai em um backup JSON, a qualquer momento.',
    },
  ],
  closingTitle: 'O lead de agora não espera quatro horas.',
  closingBody:
    'Criar a conta leva dois minutos; o primeiro canal e a base de preços entram depois, no próprio painel.',
  closingPrimary: 'Ativar atendimento',
  closingSecondary: 'Entrar',
  footer:
    'Vendedor com IA multicanal para clínicas, estúdios, oficinas e escolas. Produto de Edson Cantuaria —',
};
