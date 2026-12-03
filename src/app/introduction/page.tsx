import { IntroPage } from '@/site/intro-page';
import { shareMeta } from '@/site/share';

export const metadata = shareMeta({
  title: 'Introduction',
  description:
    'What Agent Parts is, what is in it, and how to use a part: interface parts for AI agents, each with its states, its code and a prompt.',
  path: '/introduction/',
});

export default function Page() {
  return <IntroPage />;
}
