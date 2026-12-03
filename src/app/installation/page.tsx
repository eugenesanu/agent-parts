import { InstallPage } from '@/site/install-page';
import { shareMeta } from '@/site/share';

export const metadata = shareMeta({
  title: 'Installation',
  description:
    'Three ways to put a part in your project: one line that installs it, a prompt for your coding agent, or the files copied by hand.',
  path: '/installation/',
});

export default function Page() {
  return <InstallPage />;
}
