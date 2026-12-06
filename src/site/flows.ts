/** Whole stories built from the parts. A server page reads this, so it holds no client code. */
export interface Flow {
  slug: string;
  name: string;
  /** The shorter label the side menu shows. */
  nav: string;
  blurb: string;
}

export const FLOWS: Flow[] = [
  {
    slug: 'onboarding-that-fills-itself',
    name: 'Onboarding that fills itself',
    nav: 'Onboarding',
    blurb: 'A planning tool set up from first open to first return visit. No sign-up form and no chat interview.',
  },
  {
    slug: 'plan-check-beside-the-drawing',
    name: 'Plan check beside the drawing',
    nav: 'Plan check',
    blurb:
      'A permit review where every rule the agent checked points to its place on the sheet, and one press sends the notes.',
  },
  {
    slug: 'hire-an-agent',
    name: 'Hire an agent',
    nav: 'Hire an agent',
    blurb: 'A new agent is briefed by voice, given its limits and tried on five real requests before it starts.',
  },
];

export const flowHref = (slug: string) => `/flows/${slug}/`;
