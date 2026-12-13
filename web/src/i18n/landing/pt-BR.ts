import type { LandingCopy } from './types.js';

export const PT_BR: LandingCopy = {
  sectionsLabel: 'Seções da página',
  languageLabel: 'Idioma',
  nav: {
    demo: 'Demonstração',
    who: 'Para quem',
    channels: 'Canais',
    how: 'Como funciona',
    plans: 'Planos',
    faq: 'Perguntas',
  },
  login: 'Entrar',
  signup: 'Criar conta',
  title: 'O vendedor com IA de quem vive de hora marcada.',
  sub: 'Cada conversa que chega ocupa um horário na agenda até virar cliente.',
  ctaPrimary: 'Ativar atendimento',
  ctaSecondary: 'Entrar',
  segments: [
    { name: 'Clínicas', line: 'Valor de consulta e horário saem do que você cadastrou.' },
    { name: 'Estúdios', line: 'Planos, aula experimental e vaga na turma, na conversa.' },
    { name: 'Oficinas', line: 'Serviço, preço de tabela e dia de entrada do veículo.' },
    { name: 'Escolas', line: 'Mensalidade, turmas e visita marcada sem fila.' },
  ],
  demo: {
    title: 'Um dia na agenda',
    intro: 'Pergunte como um cliente do Estúdio Vento, um negócio fictício.',
    business: 'Kavren · Estúdio Vento',
    status: 'negócio fictício de demonstração',
    widgetName: 'Widget do site',
    exampleBadge: 'Exemplo',
    exampleNote: 'Conversa ilustrativa. Não é um atendimento real.',
    liveNote: 'Daqui para baixo: respostas do serviço de demonstração.',
    stageNova: 'Nova',
    stageConversa: 'Em conversa',
    stageAgendada: 'Agendada',
    stageCliente: 'Cliente',
    slotFree: 'Livre',
    bookedDetail: 'Aula experimental reservada na conversa.',
    receiptState: 'Comprovante para conferência',
    handoffState: 'Passou para o time',
    question: 'Oi! Quanto custa o plano de 8 aulas?',
    answer:
      'O Plano Ritmo fica em R$ 420/mês — são 8 aulas por mês com horário fixo. A avaliação postural inicial é gratuita para alunos novos. Quer reservar uma aula experimental?',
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
  },
  channelsTitle: 'Cinco canais, um funil',
  channels: [
    {
      kind: 'whatsapp',
      name: 'WhatsApp',
      desc: 'No número do negócio, via WAHA ou Meta Cloud API.',
    },
    {
      kind: 'widget',
      name: 'Widget do site',
      desc: 'Uma linha de script no seu site, com a mesma base.',
    },
    { kind: 'voz', name: 'Voz', desc: 'Conversa falada no widget, com transcrição.' },
    {
      kind: 'telegram',
      name: 'Telegram',
      desc: 'Bot oficial do negócio com catálogo e agendamento.',
    },
    {
      kind: 'instagram',
      name: 'Instagram',
      desc: 'DMs respondidas dentro da janela oficial da plataforma.',
    },
  ],
  howTitle: 'Funil, agenda e cobrança no mesmo sistema',
  steps: [
    {
      title: 'Funil',
      body: 'Cada contato tem uma etapa visível: nova, em conversa, agendada, cliente ou perdida. Quando precisa de gente, o time é chamado.',
    },
    {
      title: 'Agenda',
      body: 'O horário é oferecido e marcado dentro da conversa, respeitando o seu expediente.',
    },
    {
      title: 'Cobrança',
      body: 'O comprovante enviado pelo cliente vira valor e pagador extraídos, para o time aprovar.',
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
      q: 'O Kavren inventa preço ou desconto?',
      a: 'Não. Ele responde com base nos documentos cadastrados e cita a fonte. Sem fonte confirmada, passa para o time.',
    },
    {
      q: 'Como funciona o pagamento do plano?',
      a: 'Plano mensal no Pix, ou metade agora e metade em 15 dias; no pacote anual, até 12× sem juros.',
    },
  ],
  closingTitle: 'O lead de agora não espera quatro horas.',
  closingBody:
    'Crie sua conta, conecte o primeiro canal e acompanhe cada conversa com a fonte citada.',
  closingPrimary: 'Ativar atendimento',
  closingSecondary: 'Entrar',
  footer:
    'Vendedor com IA multicanal para clínicas, estúdios, oficinas e escolas. Produto de Edson Cantuaria —',
};
