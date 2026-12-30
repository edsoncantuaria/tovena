import type { LandingCopy } from './types.js';

export const ES: LandingCopy = {
  sectionsLabel: 'Secciones de la página',
  languageLabel: 'Idioma',
  nav: { demo: 'Prueba', channels: 'Canales', funnel: 'Embudo', plans: 'Planes', faq: 'Preguntas' },
  login: 'Entrar',
  signup: 'Crear cuenta',
  hero: {
    eyebrow: 'Vendedor con IA multicanal',
    lineA: 'El vendedor con IA',
    lineB: 'de quien vive de horario agendado.',
    sub: 'Responde en el canal donde el cliente escribió, cita la fuente de cada precio, reserva el horario y entrega la conversación al equipo cuando hace falta una persona.',
    ctaPrimary: 'Activar atención',
    ctaSecondary: 'Entrar',
    focusLead: 'Atiende por',
    segmentsLabel: 'Para quién',
    segments: ['Clínicas', 'Estudios', 'Talleres', 'Escuelas'],
    fanLabel: 'Fragmentos de conversación de ejemplo, uno por canal',
    inbox: 'Bandeja de entrada',
    inboxCount: (n) => `${n} conversaciones`,
    fanExample: 'Ejemplos ilustrativos',
    fan: [
      {
        kind: 'widget',
        name: 'Sitio',
        fragment: '¿Hay horario el jueves por la mañana?',
        time: '09:41',
      },
      {
        kind: 'whatsapp',
        name: 'WhatsApp',
        fragment: '¿Cuánto cuesta el plan de 8 clases?',
        time: '10:02',
      },
      {
        kind: 'voz',
        name: 'Voz',
        fragment: 'Quiero agendar una evaluación para la próxima semana.',
        time: '10:15',
      },
      { kind: 'telegram', name: 'Telegram', fragment: '¿Se puede mover al sábado?', time: '11:20' },
      {
        kind: 'instagram',
        name: 'Instagram',
        fragment: 'Vi la historia: ¿queda lugar en el grupo de las 19 h?',
        time: '12:48',
      },
    ],
  },
  demo: {
    title: 'Pregunte como un cliente',
    intro:
      'La respuesta sale del catálogo de un negocio ficticio, Estúdio Vento, con la fuente citada. Sin fuente, no se dice ningún precio.',
    business: 'Tovena · Estúdio Vento',
    status: 'negocio ficticio de demostración',
    exampleBadge: 'Ejemplo',
    exampleNote: 'Conversación ilustrativa. No es una atención real.',
    liveNote: 'De aquí hacia abajo: respuestas del servicio de demostración.',
    question: '¡Hola! ¿Cuánto cuesta el plan de 8 clases?',
    answer:
      'El Plan Ritmo cuesta R$ 420/mes: son 8 clases al mes con horario fijo. La evaluación postural inicial es gratuita para alumnos nuevos. ¿Reservar una clase de prueba?',
    sourceTitle: 'Catálogo — Planes (ejemplo)',
    sourceExcerpt: '“Plan Ritmo — 8 clases/mes, horario fijo — R$ 420/mes.”',
    sourceLabel: 'Fuente',
    repliedIn: (s) => `respondió en ${s}`,
    suggestions: ['¿Puedo agendar mañana?', '¿Tienen kendo?'],
    suggestionsLabel: 'Preguntas de ejemplo',
    inputLabel: 'Escriba su pregunta',
    placeholder: 'Pregunte como un cliente…',
    send: 'Enviar pregunta',
    unavailableBadge: 'No disponible',
    unavailable:
      'La demostración en vivo no responde ahora. No se generó ningún horario, precio ni respuesta.',
    received: 'Mensaje recibido. El equipo responde esta conversación.',
    slotLabel: 'Horario reservado',
    slotBooked: 'Clase de prueba · mañana 09:00 (ejemplo)',
    leadToken: 'Lead',
    stages: ['Nueva', 'En conversación', 'Agendada', 'Cliente'],
  },
  funnel: {
    eyebrow: 'Cómo funciona',
    title: 'Cada conversación tiene lugar en el embudo',
    intro:
      'Contacto nuevo, conversación, horario agendado, cliente o perdida: la etapa es visible y cambia con la conversación.',
    stages: [
      { name: 'Nueva', line: 'Llegó por un canal y recibió su canal de origen.' },
      { name: 'En conversación', line: 'El agente responde con fuente o llama al equipo.' },
      { name: 'Agendada', line: 'Horario reservado sin conflicto en la agenda.' },
      { name: 'Cliente', line: 'Venta cerrada y cobro confirmado.' },
      { name: 'Perdida', line: 'Motivo registrado; se puede retomar.' },
    ],
    sampleLeads: ['Beatriz N.', 'Thiago V.', 'Helena P.', 'Marcos O.'],
    rows: [
      {
        title: 'Embudo',
        body: 'El equipo ve quién necesita una persona y asume la conversación sin perder el historial.',
      },
      {
        title: 'Agenda',
        body: 'Agendar, reagendar y cancelar respetan el horario de atención y los horarios ocupados.',
      },
      {
        title: 'Cobro',
        body: 'Un plan pagado solo se activa cuando el proveedor confirma el pago por webhook firmado.',
      },
    ],
  },
  planHighlight: 'Más elegido',
  menuOpen: 'Abrir menú',
  menuClose: 'Cerrar menú',
  channelsTitle: 'Cinco canales, un embudo',
  channels: [
    {
      kind: 'whatsapp',
      name: 'WhatsApp',
      desc: 'En el número del negocio, vía WAHA o Meta Cloud API.',
    },
    {
      kind: 'widget',
      name: 'Sitio',
      desc: 'Una línea de script en el sitio, con la misma base de conocimiento.',
    },
    { kind: 'voz', name: 'Voz', desc: 'Conversación hablada en el widget, con transcripción.' },
    { kind: 'telegram', name: 'Telegram', desc: 'Bot del negocio con catálogo y agenda.' },
    {
      kind: 'instagram',
      name: 'Instagram',
      desc: 'DMs respondidos dentro de la ventana oficial de la plataforma.',
    },
  ],
  plansTitle: 'Planes por negocio',
  plansIntro:
    'Pix al contado, mitad ahora y mitad en 15 días, o paquete anual hasta en 12× sin intereses.',
  perMonth: '/mes',
  startWith: (plan) => `Empezar por el plan ${plan}`,
  faqTitle: 'Preguntas frecuentes',
  faq: [
    {
      q: '¿Tovena inventa precios o descuentos?',
      a: 'No. La respuesta sale de los documentos registrados y cita la fuente. Sin fuente confirmada, la conversación pasa al equipo.',
    },
    {
      q: '¿Cómo funciona el pago del plan?',
      a: 'Plan mensual por Pix, o mitad ahora y mitad en 15 días; en el paquete anual, hasta 12× sin intereses. El plan solo cambia cuando el proveedor confirma.',
    },
    {
      q: '¿Cuándo pasa una conversación a una persona?',
      a: 'Cuando el cliente pide atención humana, pide un descuento fuera de la tabla o falta fuente para responder. El equipo asume y devuelve al agente cuando quiera.',
    },
    {
      q: '¿Se pueden llevar los datos?',
      a: 'Sí. Leads, conversaciones y facturas salen en CSV y la cuenta completa sale en una copia JSON, en cualquier momento.',
    },
  ],
  closingTitle: 'El lead de ahora no espera cuatro horas.',
  closingBody:
    'Crear la cuenta toma dos minutos; el primer canal y la base de precios entran después, en el propio panel.',
  closingPrimary: 'Activar atención',
  closingSecondary: 'Entrar',
  footer:
    'Vendedor con IA multicanal para clínicas, estudios, talleres y escuelas. Producto de Edson Cantuaria —',
};
