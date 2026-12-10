import type { Choice } from './clarifying-question';

/** The people the demos ask about. The first two are the choices, the rest are found by their name. */
export const CHOICES: Choice[] = [
  { id: 'carter', title: 'Sam Carter', hint: 'Finance, emailed last week', initials: 'SC', tint: '#f5b544' },
  { id: 'okafor', title: 'Sam Okafor', hint: 'Design, no emails yet', initials: 'SO', tint: '#7cb8ff' },
];

export const PEOPLE: Choice[] = [
  { id: 'haddad', title: 'Samira Haddad', hint: 'Legal', tint: '#c9a2ff' },
  { id: 'brandt', title: 'Samuel Brandt', hint: 'Sales', tint: '#6ee7a0' },
  { id: 'reyes', title: 'Samantha Reyes', hint: 'Marketing', tint: '#ff9d8a' },
  { id: 'nowak', title: 'Sasha Nowak', hint: 'Finance', tint: '#7ad7e0' },
  { id: 'raman', title: 'Priya Raman', hint: 'Finance', tint: '#f5b544' },
  { id: 'vidal', title: 'Tomás Vidal', hint: 'Design', tint: '#c9a2ff' },
  { id: 'lin', title: 'Mei Lin', hint: 'Operations', tint: '#7cb8ff' },
  { id: 'weber', title: 'Jonas Weber', hint: 'Engineering', tint: '#c9a2ff' },
  { id: 'diallo', title: 'Amara Diallo', hint: 'People', tint: '#6ee7a0' },
];
