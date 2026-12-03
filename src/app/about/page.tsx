import { AboutPage } from '@/site/about-page';
import { shareMeta } from '@/site/share';

export const metadata = shareMeta({
  title: 'About',
  description: 'Agent Parts is designed and built by Eugen Eşanu, product designer and design engineer.',
  path: '/about/',
});

export default function Page() {
  return <AboutPage />;
}
