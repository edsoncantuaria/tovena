import type { LandingCopy } from './types.js';

export const EN: LandingCopy = {
  sectionsLabel: 'Page sections',
  languageLabel: 'Language',
  nav: {
    demo: 'Demo',
    who: 'Who it is for',
    channels: 'Channels',
    how: 'How it works',
    plans: 'Plans',
    faq: 'FAQ',
  },
  login: 'Sign in',
  signup: 'Create account',
  title: 'The AI salesperson for businesses that run on appointments.',
  sub: 'Every conversation that arrives takes a slot in the schedule — until it becomes a customer.',
  ctaPrimary: 'Activate attendance',
  ctaSecondary: 'Sign in',
  segments: [
    { name: 'Clinics', line: 'Consultation fees and openings come from what you registered.' },
    { name: 'Studios', line: 'Plans, trial classes and class openings, inside the chat.' },
    { name: 'Workshops', line: 'Service, list price and the day the car comes in.' },
    { name: 'Schools', line: 'Tuition, classes and a booked visit, no queue.' },
  ],
  demo: {
    title: 'A day on the schedule',
    intro: 'Ask like a customer of Estúdio Vento, a fictional business.',
    business: 'Kavren · Estúdio Vento',
    status: 'fictional demo business',
    widgetName: 'Site widget',
    exampleBadge: 'Example',
    exampleNote: 'Illustrative conversation. Not a real customer exchange.',
    liveNote: 'Below this line: replies from the demo service.',
    stageNova: 'New',
    stageConversa: 'In conversation',
    stageAgendada: 'Booked',
    stageCliente: 'Customer',
    slotFree: 'Free',
    bookedDetail: 'Trial class booked right in the chat.',
    receiptState: 'Receipt awaiting review',
    handoffState: 'Handed to the team',
    question: 'Hi! How much is the 8-class plan?',
    answer:
      'The Ritmo plan is R$ 420/month — 8 classes a month at a fixed time. The first posture assessment is free for new students. Would you like to book a trial class?',
    sourceTitle: 'Catalog — Plans (example)',
    sourceExcerpt: '“Ritmo plan — 8 classes/month, fixed time — R$ 420/month.”',
    sourceLabel: 'Source',
    repliedIn: (s) => `replied in ${s}`,
    suggestions: ['Can I book tomorrow?', 'Do you teach kendo?'],
    suggestionsLabel: 'Example questions',
    inputLabel: 'Write your question',
    placeholder: 'Ask like a customer…',
    send: 'Send question',
    unavailableBadge: 'Unavailable',
    unavailable:
      'The live demo is not responding right now. No time slot, price or answer was generated.',
    received: 'Message received. The team will answer this conversation.',
  },
  channelsTitle: 'Five channels, one funnel',
  channels: [
    {
      kind: 'whatsapp',
      name: 'WhatsApp',
      desc: 'On the business number, through WAHA or Meta Cloud API.',
    },
    {
      kind: 'widget',
      name: 'Site widget',
      desc: 'One script line on your site, same knowledge base.',
    },
    {
      kind: 'voz',
      name: 'Voice',
      desc: 'Spoken conversation in the widget, with transcription.',
    },
    {
      kind: 'telegram',
      name: 'Telegram',
      desc: 'The official business bot with catalog and booking.',
    },
    {
      kind: 'instagram',
      name: 'Instagram',
      desc: 'DMs answered inside the platform’s official window.',
    },
  ],
  howTitle: 'Funnel, calendar and billing in one place',
  steps: [
    {
      title: 'Funnel',
      body: 'Each contact has a visible stage: new, in conversation, booked, customer or lost. When a person is needed, the team is called.',
    },
    {
      title: 'Calendar',
      body: 'The slot is offered and booked inside the chat, within your opening hours.',
    },
    {
      title: 'Billing',
      body: 'A receipt sent by the customer is turned into amount and payer for your team to approve.',
    },
  ],
  plansTitle: 'Plans per business',
  plansIntro:
    'Pix up front, half now and half in 15 days, or an annual package in up to 12 interest-free instalments.',
  perMonth: '/month',
  startWith: (plan) => `Start with the ${plan} plan`,
  faqTitle: 'Frequently asked questions',
  faq: [
    {
      q: 'Does Kavren make up prices or discounts?',
      a: 'No. It answers from the documents you registered and cites the source. Without a confirmed source, it hands off to your team.',
    },
    {
      q: 'How is the plan paid?',
      a: 'Monthly by Pix, or half now and half in 15 days; the annual package allows up to 12 interest-free instalments.',
    },
  ],
  closingTitle: 'A lead asking now will not wait four hours.',
  closingBody:
    'Create your account, connect the first channel and follow every conversation with its cited source.',
  closingPrimary: 'Activate attendance',
  closingSecondary: 'Sign in',
  footer:
    'Multichannel AI salesperson for clinics, studios, workshops and schools. A product by Edson Cantuaria —',
};
