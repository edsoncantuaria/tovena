import type { LandingCopy } from './types.js';

export const ES: LandingCopy = {
  sectionsLabel: 'Secciones de la página',
  languageLabel: 'Idioma',
  nav: {
    demo: 'Demostración',
    who: 'Para quién',
    channels: 'Canales',
    how: 'Cómo funciona',
    plans: 'Planes',
    faq: 'Preguntas',
  },
  login: 'Entrar',
  signup: 'Crear cuenta',
  title: 'El vendedor con IA de quien vive de citas.',
  sub: 'Cada conversación que llega ocupa un horario en la agenda hasta volverse cliente.',
  ctaPrimary: 'Activar atención',
  ctaSecondary: 'Entrar',
  segments: [
    {
      name: 'Clínicas',
      line: 'El valor de la consulta y los horarios salen de lo que registraste.',
    },
    { name: 'Estudios', line: 'Planes, clase de prueba y cupo, en la conversación.' },
    { name: 'Talleres', line: 'Servicio, precio de lista y día de ingreso del vehículo.' },
    { name: 'Escuelas', line: 'Cuotas, grupos y visita agendada sin fila.' },
  ],
  demo: {
    title: 'Un día en la agenda',
    intro: 'Pregunta como un cliente de Estúdio Vento, un negocio ficticio.',
    business: 'Kavren · Estúdio Vento',
    status: 'negocio ficticio de demostración',
    widgetName: 'Widget web',
    exampleBadge: 'Ejemplo',
    exampleNote: 'Conversación ilustrativa. No es una atención real.',
    liveNote: 'A partir de aquí: respuestas del servicio de demostración.',
    stageNova: 'Nueva',
    stageConversa: 'En conversación',
    stageAgendada: 'Agendada',
    stageCliente: 'Cliente',
    slotFree: 'Libre',
    bookedDetail: 'Clase de prueba reservada en la conversación.',
    receiptState: 'Comprobante para revisión',
    handoffState: 'Pasó al equipo',
    question: '¡Hola! ¿Cuánto cuesta el plan de 8 clases?',
    answer:
      'El Plan Ritmo cuesta R$ 420/mes — son 8 clases al mes con horario fijo. La evaluación postural inicial es gratuita para alumnos nuevos. ¿Quieres reservar una clase de prueba?',
    sourceTitle: 'Catálogo — Planes (ejemplo)',
    sourceExcerpt: '“Plan Ritmo — 8 clases/mes, horario fijo — R$ 420/mes.”',
    sourceLabel: 'Fuente',
    repliedIn: (s) => `respondió en ${s}`,
    suggestions: ['¿Puedo agendar mañana?', '¿Tienen clase de kendo?'],
    suggestionsLabel: 'Preguntas de ejemplo',
    inputLabel: 'Escribe tu pregunta',
    placeholder: 'Pregunta como un cliente…',
    send: 'Enviar pregunta',
    unavailableBadge: 'No disponible',
    unavailable:
      'La demostración en vivo no está respondiendo ahora. No se generó ningún horario, precio ni respuesta.',
    received: 'Mensaje recibido. El equipo responde esta conversación.',
  },
  channelsTitle: 'Cinco canales, un embudo',
  channels: [
    {
      kind: 'whatsapp',
      name: 'WhatsApp',
      desc: 'En el número del negocio, vía WAHA o Meta Cloud API.',
    },
    {
      kind: 'widget',
      name: 'Widget web',
      desc: 'Una línea de script en tu sitio, con la misma base.',
    },
    { kind: 'voz', name: 'Voz', desc: 'Conversación hablada en el widget, con transcripción.' },
    {
      kind: 'telegram',
      name: 'Telegram',
      desc: 'Bot oficial del negocio con catálogo y agenda.',
    },
    {
      kind: 'instagram',
      name: 'Instagram',
      desc: 'DMs respondidos dentro de la ventana oficial de la plataforma.',
    },
  ],
  howTitle: 'Embudo, agenda y cobro en un mismo lugar',
  steps: [
    {
      title: 'Embudo',
      body: 'Cada contacto tiene una etapa visible: nuevo, en conversación, agendado, cliente o perdido. Cuando hace falta una persona, se llama al equipo.',
    },
    {
      title: 'Agenda',
      body: 'La hora se ofrece y se reserva dentro de la conversación, respetando tu horario.',
    },
    {
      title: 'Cobro',
      body: 'El comprobante que envía el cliente se convierte en valor y pagador para que el equipo apruebe.',
    },
  ],
  plansTitle: 'Planes por negocio',
  plansIntro:
    'Pix al contado, mitad ahora y mitad en 15 días, o paquete anual en hasta 12 cuotas sin interés.',
  perMonth: '/mes',
  startWith: (plan) => `Empezar con el plan ${plan}`,
  faqTitle: 'Preguntas frecuentes',
  faq: [
    {
      q: '¿Kavren inventa precios o descuentos?',
      a: 'No. Responde con los documentos registrados y cita la fuente. Sin fuente confirmada, pasa al equipo.',
    },
    {
      q: '¿Cómo se paga el plan?',
      a: 'Mensual por Pix, o mitad ahora y mitad en 15 días; el paquete anual admite hasta 12 cuotas sin interés.',
    },
  ],
  closingTitle: 'El lead de ahora no espera cuatro horas.',
  closingBody:
    'Crea tu cuenta, conecta el primer canal y sigue cada conversación con la fuente citada.',
  closingPrimary: 'Activar atención',
  closingSecondary: 'Entrar',
  footer:
    'Vendedor con IA multicanal para clínicas, estudios, talleres y escuelas. Un producto de Edson Cantuaria —',
};
