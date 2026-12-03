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
];

export const flowHref = (slug: string) => `/flows/${slug}/`;
