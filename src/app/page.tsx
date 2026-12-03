import { HomePage } from '@/site/home-page';
import { shareMeta } from '@/site/share';
import { SITE_BLURB, SITE_NAME } from '@/site/site';

export const metadata = {
  ...shareMeta({ description: SITE_BLURB, path: '/' }),
  title: `${SITE_NAME} · Human-in-the-loop UI for AI agents`,
};

export default function Page() {
  return <HomePage />;
}
