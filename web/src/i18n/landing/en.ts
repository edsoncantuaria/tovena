import type { LandingCopy } from './types.js';

export const EN: LandingCopy = {
  sectionsLabel: 'Page sections',
  languageLabel: 'Language',
  nav: { demo: 'Proof', channels: 'Channels', funnel: 'Funnel', plans: 'Plans', faq: 'Questions' },
  login: 'Sign in',
  signup: 'Create account',
  hero: {
    eyebrow: 'Multichannel AI salesperson',
    lineA: 'The AI salesperson',
    lineB: 'for businesses that run on appointments.',
    sub: 'Answers on the channel where the customer wrote, cites the source of every price, books the slot and hands the conversation to the team when a person is needed.',
    ctaPrimary: 'Activate support',
    ctaSecondary: 'Sign in',
    focusLead: 'Answers on',
    segmentsLabel: 'Built for',
    segments: ['Clinics', 'Studios', 'Workshops', 'Schools'],
    fanLabel: 'Example conversation fragments, one per channel',
    inbox: 'Inbox',
    inboxCount: (n) => `${n} conversations`,
    fanExample: 'Illustrative examples',
    fan: [
      {
        kind: 'widget',
        name: 'Site',
        fragment: 'Is there a slot Thursday morning?',
        time: '09:41',
      },
      {
        kind: 'whatsapp',
        name: 'WhatsApp',
        fragment: 'How much is the 8-class plan?',
        time: '10:02',
      },
      {
        kind: 'voz',
        name: 'Voice',
        fragment: 'I want to book an assessment for next week.',
        time: '10:15',
      },
      {
        kind: 'telegram',
        name: 'Telegram',
        fragment: 'Can it be moved to Saturday?',
        time: '11:20',
      },
      {
        kind: 'instagram',
        name: 'Instagram',
        fragment: 'Saw the story: any seat left in the 7 pm class?',
        time: '12:48',
      },
    ],
  },
  demo: {
    title: 'Ask like a customer',
    intro:
      'The answer comes from the catalog of a fictional business, Estúdio Vento, with the source cited. Without a source, no price is stated.',
    business: 'Tovena · Estúdio Vento',
    status: 'fictional demo business',
    exampleBadge: 'Example',
    exampleNote: 'Illustrative conversation. Not a real customer exchange.',
    liveNote: 'From here down: replies from the demo service.',
    question: 'Hi! How much is the 8-class plan?',
    answer:
      'The Ritmo plan is R$ 420/month: 8 classes a month at a fixed time. The initial posture assessment is free for new students. Want to book a trial class?',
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
      'The live demo is not responding right now. No slot, price or reply was generated.',
    received: 'Message received. The team answers this conversation.',
    slotLabel: 'Slot reserved',
    slotBooked: 'Trial class · tomorrow 09:00 (example)',
    leadToken: 'Lead',
    stages: ['New', 'In conversation', 'Booked', 'Customer'],
  },
  funnel: {
    eyebrow: 'How it works',
    title: 'Every conversation has a place in the funnel',
    intro:
      'New contact, conversation, booked slot, customer or lost: the stage is visible and moves with the conversation.',
    stages: [
      { name: 'New', line: 'Arrived through a channel and got its source channel.' },
      { name: 'In conversation', line: 'The agent answers with a source or calls the team.' },
      { name: 'Booked', line: 'Slot reserved with no conflict on the schedule.' },
      { name: 'Customer', line: 'Sale closed and billing confirmed.' },
      { name: 'Lost', line: 'Reason recorded; can be resumed.' },
    ],
    sampleLeads: ['Beatriz N.', 'Thiago V.', 'Helena P.', 'Marcos O.'],
    rows: [
      {
        title: 'Funnel',
        body: 'The team sees who needs a person and takes over without losing the history.',
      },
      {
        title: 'Schedule',
        body: 'Booking, rescheduling and cancelling respect opening hours and taken slots.',
      },
      {
        title: 'Billing',
        body: 'A paid plan only becomes active when the provider confirms the payment by signed webhook.',
      },
    ],
  },
  planHighlight: 'Most chosen',
  menuOpen: 'Open menu',
  menuClose: 'Close menu',
  channelsTitle: 'Five channels, one funnel',
  channels: [
    {
      kind: 'whatsapp',
      name: 'WhatsApp',
      desc: 'On the business number, via WAHA or Meta Cloud API.',
    },
    {
      kind: 'widget',
      name: 'Site',
      desc: 'One script line on the site, with the same knowledge base.',
    },
    { kind: 'voz', name: 'Voice', desc: 'Spoken conversation in the widget, with transcript.' },
    { kind: 'telegram', name: 'Telegram', desc: 'Business bot with catalog and booking.' },
    {
      kind: 'instagram',
      name: 'Instagram',
      desc: 'DMs answered within the platform’s official window.',
    },
  ],
  plansTitle: 'Plans per business',
  plansIntro:
    'Pix upfront, half now and half in 15 days, or an annual package up to 12× interest-free.',
  perMonth: '/month',
  startWith: (plan) => `Start with the ${plan} plan`,
  faqTitle: 'Frequently asked questions',
  faq: [
    {
      q: 'Does Tovena make up prices or discounts?',
      a: 'No. The answer comes from the registered documents and cites the source. Without a confirmed source, the conversation goes to the team.',
    },
    {
      q: 'How does plan payment work?',
      a: 'Monthly plan on Pix, or half now and half in 15 days; on the annual package, up to 12× interest-free. The plan only changes when the provider confirms.',
    },
    {
      q: 'When does a conversation go to a person?',
      a: 'When the customer asks for a human, asks for a discount outside the table, or no source exists to answer. The team takes over and hands back to the agent whenever it wants.',
    },
    {
      q: 'Can the data be taken away?',
      a: 'Yes. Leads, conversations and invoices export as CSV and the whole account exports as a JSON backup, any time.',
    },
  ],
  closingTitle: 'The lead of right now does not wait four hours.',
  closingBody:
    'Creating the account takes two minutes; the first channel and the price base come later, in the dashboard itself.',
  closingPrimary: 'Activate support',
  closingSecondary: 'Sign in',
  footer:
    'Multichannel AI salesperson for clinics, studios, workshops and schools. A product by Edson Cantuaria —',
};
