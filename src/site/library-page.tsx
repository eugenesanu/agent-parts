'use client';

import { useId, useState } from 'react';

import { FlowCard } from './flow-card';
import { FLOWS } from './flows';
import { PART_ORDER, PartCard, SHELF_OF } from './part-card';
import { Segmented, tabId } from './segmented';
import { SHELVES } from './shelves';

const ALL = 'All';

export function LibraryPage() {
  const [shelf, setShelf] = useState(ALL);
  const panel = useId();
  // Only shelves that already hold a part get a filter.
  const shelves = [
    ALL,
    ...SHELVES.map((item) => item.name).filter((name) => PART_ORDER.some((slug) => SHELF_OF[slug] === name)),
  ];
  const shown = PART_ORDER.filter((slug) => shelf === ALL || SHELF_OF[slug] === shelf);

  return (
    <div className="mx-auto max-w-[980px]">
      <h1 className="text-[36px] font-medium leading-[44px] tracking-[-0.025em]">Interface parts for AI agents</h1>
      <p className="mt-2 max-w-[560px] text-base text-soft">
        Small, finished pieces for the moments an agent asks, acts, fails and answers. Each one comes with its states,
        its code and a prompt.
      </p>

      {/* The shelves are tabs over the grid. On a phone the track runs past the edge and scrolls sideways. */}
      <div className="-mx-5 mt-7 overflow-x-auto px-5 sm:mx-0 sm:px-0" style={{ scrollbarWidth: 'none' }}>
        <div className="w-max py-0.5">
          <Segmented
            tabs
            panel={panel}
            label="Shelf"
            items={shelves.map((name) => ({ id: name, label: name }))}
            value={shelf}
            onChange={setShelf}
          />
        </div>
      </div>

      <div
        id={panel}
        role="tabpanel"
        aria-labelledby={tabId(panel, shelf)}
        className="mt-6 grid gap-x-5 gap-y-9 sm:grid-cols-2"
      >
        {/* Whole stories built from the parts open the grid, each as wide as the grid. They belong to no shelf. */}
        {shelf === ALL &&
          FLOWS.map((flow) => (
            <div key={flow.slug} className="sm:col-span-2">
              <FlowCard slug={flow.slug} />
            </div>
          ))}
        {shown.map((slug) => (
          <PartCard key={slug} slug={slug} />
        ))}
      </div>
    </div>
  );
}
