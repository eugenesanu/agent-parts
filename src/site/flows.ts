/** Whole stories built from the parts. A server page reads this, so it holds no client code. */
export interface Flow {
  slug: string;
  name: string;
  blurb: string;
}

export const FLOWS: Flow[] = [
  {
    slug: 'onboarding-that-fills-itself',
    name: 'Onboarding that fills itself',
    blurb:
      'A planning tool set up from first open to first return visit. No sign-up form and no chat interview.',
  },
];

export const flowHref = (slug: string) => `/flows/${slug}/`;
