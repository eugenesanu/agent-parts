import { shareMeta } from '@/site/share';
import { SkillPage } from '@/site/skill-page';

export const metadata = shareMeta({
  title: 'Skill',
  description:
    'Agent Parts as a skill for your coding agent. It picks the right part for a moment, puts it in your project, and audits an agent screen you already have.',
  path: '/skill/',
});

export default function Page() {
  return <SkillPage />;
}
