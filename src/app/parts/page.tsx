import { LibraryPage } from '@/site/library-page';
import { shareMeta } from '@/site/share';

export const metadata = shareMeta({
  title: 'Parts',
  description: 'Every part, by shelf: chat, working, answers, checks, workflows and control.',
  path: '/parts/',
});

export default function Page() {
  return <LibraryPage />;
}
