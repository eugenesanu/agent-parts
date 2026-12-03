import { ShotStage } from '@/shots/stage';

/** A stage for recorded shots (see shots/). Its .dev.tsx name keeps it off the built site: see next.config.ts. */
export default function Page() {
  return <ShotStage />;
}
