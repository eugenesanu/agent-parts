import { sharedRuns } from '@/site/sources';

export const dynamic = 'force-static';

/** The Kit tab's coloured code, fetched once by the pages of the parts that use it. */
export async function GET() {
  return Response.json(await sharedRuns('kit'));
}
