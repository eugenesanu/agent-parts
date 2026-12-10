import { DesignSystemPage } from '@/site/design-system-page';
import { shareMeta } from '@/site/share';
import { KIT } from '@/site/sources';

export const metadata = shareMeta({
  title: 'Design system',
  description: 'The colours and pieces every part is built from: keys, links, chips, options, pills and switches.',
  path: '/design-system/',
});

export default function Page() {
  return <DesignSystemPage kit={KIT} />;
}
