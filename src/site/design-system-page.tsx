'use client';

import {
  ArrowUpRight,
  Copy,
  Info,
  MoreHorizontal,
  Paperclip,
  RotateCcw,
  Sparkles,
  ThumbsUp,
  Undo2,
} from 'lucide-react';
import { useState, type CSSProperties, type ReactNode } from 'react';

import * as KitIcons from '@/parts/kit/icons';
import {
  Button,
  Checkbox,
  Chip,
  CopyButton,
  Disclosure,
  Field,
  IconButton,
  LinkButton,
  Menu,
  Meter,
  Option,
  OptionGroup,
  Pill,
  Popover,
  Radio,
  RadioGroup,
  Segmented,
  Switch,
  TabPanel,
  Tabs,
  TextLink,
  Toaster,
  ToolRow,
} from '@/parts/kit/ui';

import {
  BusyDemo,
  DialogDemo,
  FinishedDemo,
  LightDemo,
  LoaderDemo,
  PickedDemo,
  RevealDemo,
  RollDemo,
  ShimmerDemo,
  SortDemo,
  SpinnerDemo,
  ToastDemo,
} from './design-system-motion';
import { GlowMaker } from './glow-maker';
import { Mono } from './prose';
import { SITE_URL } from './site';

const TEXT = 'max-w-[640px] text-pretty text-base leading-body text-soft';
const HEADING = 'mt-14 text-heading font-medium leading-heading tracking-title text-ink';

/** The values in kit.css's first `:root`, by their whole names. */
export type KitValues = Record<string, string>;

type Tokens = { group: string; items: { token: string; use: string; words?: boolean }[] }[];

const COLOURS: Tokens = [
  {
    group: 'Ground',
    items: [
      { token: 'page', use: 'What the parts sit on' },
      { token: 'surface', use: 'The card' },
      { token: 'raised', use: 'Menus and popovers' },
      { token: 'float', use: 'Tips' },
    ],
  },
  {
    group: 'Words',
    items: [
      { token: 'text', use: 'Titles, values, keys', words: true },
      { token: 'soft', use: 'Details, second lines', words: true },
      { token: 'faint', use: 'Times, counts. Never lower', words: true },
    ],
  },
  {
    group: 'Meaning',
    items: [
      { token: 'green', use: 'Done, safe, kept' },
      { token: 'amber', use: 'Waits on a person' },
      { token: 'red', use: 'Failed, can’t be undone' },
    ],
  },
  {
    group: 'The voice: its bars, the light, the loader',
    items: [
      { token: 'hue-blue', use: 'The tail' },
      { token: 'hue-violet', use: 'Next to it' },
      { token: 'hue-pink', use: 'Warmer' },
      { token: 'hue-peach', use: 'The end' },
    ],
  },
];

const CORNERS: Tokens = [
  {
    group: 'Surfaces',
    items: [
      { token: 'card', use: 'Cards and windows' },
      { token: 'panel', use: 'Menus and popovers' },
    ],
  },
  {
    group: 'Pieces',
    items: [
      { token: 'key', use: 'Keys, options, tracks' },
      { token: 'field', use: 'Fields, chips, switches' },
      { token: 'pill', use: 'Pills, tips, icon keys' },
      { token: 'tag', use: 'Code in a line, bones' },
    ],
  },
];

const TIMING: Tokens = [
  {
    group: 'Four lengths',
    items: [
      { token: 'fade', use: 'What leaves, before its room closes' },
      { token: 'quick', use: 'A small answer: a tick, an icon swap' },
      { token: 'change', use: 'What changes in place: words, a colour' },
      { token: 'arrive', use: 'What arrives, and the room it opens' },
    ],
  },
  {
    group: 'Hover and order',
    items: [
      { token: 'hover', use: 'A key lighting up under the pointer' },
      { token: 'room-wait', use: 'How long words wait for their room' },
      { token: 'stagger', use: 'Between rows that come in turn' },
    ],
  },
  {
    group: 'A loop',
    items: [{ token: 'shimmer-time', use: 'A light across working words, and its rest' }],
  },
];

interface TypeRow {
  role: string;
  /** The kit's size and line, by name. */
  step?: [size: string, line: string];
  /** A size outside the kit, as numbers. */
  size?: string;
  weight?: number;
  className: string;
}

/** The big figure is the page's own; every other row is a kit size on a kit line. */
const TYPE: TypeRow[] = [
  {
    role: 'Big figure',
    size: '30 / 40',
    weight: 600,
    className: 'text-big font-semibold leading-10 tracking-display',
  },
  {
    role: 'Card title',
    step: ['title', 'title'],
    weight: 600,
    className: 'text-title font-semibold leading-title tracking-title',
  },
  { role: 'Row, key, value', step: ['row', 'row'], weight: 500, className: 'text-row font-medium leading-row' },
  { role: 'Words to read', step: ['row', 'read'], className: 'text-row leading-read' },
  { role: 'Field, option, label', step: ['control', 'row'], className: 'text-control leading-row' },
  {
    role: 'Detail',
    step: ['detail', 'detail'],
    weight: 400,
    className: 'text-detail leading-detail text-soft',
  },
  {
    role: 'Time, count, note',
    step: ['note', 'detail'],
    className: 'text-note leading-detail text-faint',
  },
  { role: 'Tip, pill', step: ['small', 'detail'], weight: 500, className: 'text-small font-medium leading-detail' },
  {
    role: 'Badge, axis label',
    step: ['tiny', 'tiny'],
    className: 'text-tiny leading-tiny text-faint',
  },
];

/** A kit value as a person reads it: `rgba(214, 214, 214, 0.62)` is #d6d6d6 at 62%. */
function shown(value = '') {
  const rgba = value.match(/^rgba\((\d+),\s*(\d+),\s*(\d+),\s*([\d.]+)\)$/);
  if (!rgba) return value;
  const hex = `#${rgba
    .slice(1, 4)
    .map((part) => Number(part).toString(16).padStart(2, '0'))
    .join('')}`;
  return `${hex === '#ffffff' ? 'white' : hex} at ${Math.round(Number(rgba[4]) * 100)}%`;
}

const px = (value = '') => value.replace(/px$/, '');

/** The corner glow's own colours, in its order: CORNER_GLOW names them as kit values, and a colour field needs the hex. */
const GLOW_VOICE = ['peach', 'pink', 'violet', 'blue'];

const TIMES = ['09:30', '11:00', '14:15', '16:45'];
const FILTERS = ['Refunds', 'Over €500', 'This week'];
const VIEWS = [
  { value: 'list', label: 'List' },
  { value: 'grid', label: 'Grid' },
  { value: 'board', label: 'Board' },
] as const;
const TABS = [
  { value: 'answer', label: 'Answer' },
  { value: 'sources', label: 'Sources' },
  { value: 'steps', label: 'Steps taken' },
] as const;
const TAB_TEXT: Record<(typeof TABS)[number]['value'], string> = {
  answer: 'Refund Anna Keller €48.00: the order is inside the 60-day window and the box came back unopened.',
  sources: 'Order 4421, the returns policy (section 3) and the carrier’s scan from Tuesday.',
  steps: 'Found the order, read the policy, checked the return scan, then wrote the answer.',
};
const ICONS = Object.entries(KitIcons);

/** Where the pieces are shown: the stage every part stands on. */
function Stage({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={`mt-5 flex flex-wrap items-center gap-3 rounded-card bg-stage p-6 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.03)] sm:p-8 ${className}`}
    >
      {children}
    </div>
  );
}

function Piece({ title, use, name, children }: { title: string; use: ReactNode; name: string; children: ReactNode }) {
  return (
    <section>
      <h2 className={HEADING}>{title}</h2>
      <p className={`mt-3 ${TEXT}`}>
        {use} In React: <Mono>{name}</Mono>.
      </p>
      {children}
    </section>
  );
}

function Label({ children }: { children: ReactNode }) {
  return <div className="mt-3 w-full text-xs text-faint first:mt-0">{children}</div>;
}

function Swatch({ style, children }: { style: CSSProperties; children?: ReactNode }) {
  return (
    <span
      className="grid h-12 w-12 flex-shrink-0 place-items-center rounded-key text-title font-semibold shadow-[inset_0_0_0_1px_rgba(255,255,255,0.08)]"
      style={style}
      aria-hidden
    >
      {children}
    </span>
  );
}

/** Each token's name, its value as kit.css has it, and what it is for. A swatch paints with the token itself. */
function TokenGrid({
  groups,
  kit,
  name = (token) => `--kit-${token}`,
  swatch,
}: {
  groups: Tokens;
  kit: KitValues;
  name?: (token: string) => string;
  swatch?: (item: Tokens[number]['items'][number], value: string) => ReactNode;
}) {
  return (
    <div className="mt-5 grid gap-6 rounded-card bg-stage p-6 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.03)] sm:p-8">
      {groups.map(({ group, items }) => (
        <div key={group}>
          <div className="text-xs text-faint">{group}</div>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {items.map((item) => (
              <div key={item.token} className="flex items-center gap-3">
                {swatch?.(item, `var(${name(item.token)})`)}
                <span className="min-w-0">
                  <span className="block text-detail font-medium text-ink">{item.token}</span>
                  <span className="block truncate font-mono text-small text-faint">{shown(kit[name(item.token)])}</span>
                  <span className="block text-note text-soft">{item.use}</span>
                </span>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

export function DesignSystemPage({ kit }: { kit: KitValues }) {
  const [picked, setPicked] = useState<string[]>(['Refunds']);
  const [time, setTime] = useState('11:00');
  const [view, setView] = useState<(typeof VIEWS)[number]['value']>('list');
  const [share, setShare] = useState(0.42);
  const [tab, setTab] = useState<(typeof TABS)[number]['value']>('answer');
  const [did, setDid] = useState('Nothing picked yet');
  const [budget, setBudget] = useState('');
  const [sources, setSources] = useState({ docs: true, drive: false });
  const [agreed, setAgreed] = useState(false);
  const [tries, setTries] = useState(0);
  const [when, setWhen] = useState('morning');
  const allSources = sources.docs && sources.drive;
  const someSources = sources.docs !== sources.drive;

  return (
    <div className="mx-auto max-w-[880px]">
      <h1 className="text-balance text-display font-medium leading-display tracking-display">Design system</h1>
      <p className="mt-4 max-w-[640px] text-pretty text-lead leading-lead text-ink">
        Every part is built from the same colours and the same pieces: keys, links, chips, tabs, fields, tick boxes,
        switches, menus, popovers, windows and notes, and the same motion for loading, waiting and sorting. They live in
        one kit, so a change there changes every part.
      </p>
      <p className={`mt-4 ${TEXT}`}>
        The kit is three files: <Mono>kit.css</Mono> holds the look, <Mono>ui.tsx</Mono> the React pieces and{' '}
        <Mono>icons.tsx</Mono> the filled icons. All three come with the first part you install.
      </p>

      <h2 className={HEADING}>Colour</h2>
      <p className={`mt-3 ${TEXT}`}>
        A dark card with white words at three strengths, and three colours that each mean one thing. White at low
        strength paints everything else. Every token is <Mono>--kit-</Mono> and its name.
      </p>
      <TokenGrid
        groups={COLOURS}
        kit={kit}
        swatch={({ words }, value) => (
          <Swatch style={words ? { background: 'var(--kit-surface)', color: value } : { background: value }}>
            {words ? 'Aa' : null}
          </Swatch>
        )}
      />

      <h2 className={HEADING}>Type</h2>
      <p className={`mt-3 ${TEXT}`}>
        The page’s own font. Two weights do the work: 500 for anything you read as a thing, 600 for titles and big
        numbers. Seven sizes sit on five lines that climb in 2px steps, so a row keeps its height whichever size sits in
        it. A size is <Mono>--kit-type-</Mono> and its name, a line <Mono>--kit-line-</Mono> and its name.
      </p>
      <div className="kit-card mt-5 !max-w-none !p-6 sm:!p-8">
        {TYPE.map(({ role, weight, step, size, className }) => (
          <div key={role} className="flex items-baseline gap-4 border-t border-hair py-3 first:border-0 first:pt-0">
            <span className="w-32 flex-shrink-0 text-note text-faint">
              {step ? `${px(kit[`--kit-type-${step[0]}`])} / ${px(kit[`--kit-line-${step[1]}`])}` : size}
              {weight ? `, ${weight}` : null}
            </span>
            <span className={className}>{role}</span>
            {step && (
              <span className="ml-auto hidden flex-shrink-0 font-mono text-small text-faint sm:block">
                {step[0]} / {step[1]}
              </span>
            )}
          </div>
        ))}
      </div>

      <h2 className={HEADING}>Corners</h2>
      <p className={`mt-3 ${TEXT}`}>
        Corners grow with what they round. Inside a track or a list a corner is the outer one less the gap, so the steps
        land on one another. A circle is 50% and a capsule 999px. Every corner is <Mono>--kit-radius-</Mono> and its
        name.
      </p>
      <TokenGrid
        groups={CORNERS}
        kit={kit}
        name={(token) => `--kit-radius-${token}`}
        swatch={(_, value) => <Swatch style={{ background: 'var(--kit-surface)', borderRadius: value }} />}
      />

      <h2 className={HEADING}>Timing</h2>
      <p className={`mt-3 ${TEXT}`}>
        Four lengths, by what a thing does. What leaves goes first and quickest; what arrives takes longest, and its
        words wait for the room to open. Other loops, and a sequence a part times on its own, keep their own numbers.
        Every timing is <Mono>--kit-</Mono> and its name.
      </p>
      <TokenGrid groups={TIMING} kit={kit} />

      <Piece
        title="Buttons"
        use="Secondary is the usual key. Primary, the white one, is the main action: one per card at most. Tertiary is words only, for the way out. Danger confirms what can’t be taken back. An icon in a key moves a little under the pointer, the way it points: an arrow along itself, an undo back round."
        name="<Button variant size>"
      >
        <Stage>
          <Label>Medium, 40px</Label>
          <Button variant="primary">Approve</Button>
          <Button>Edit first</Button>
          <Button variant="tertiary">Not now</Button>
          <Button variant="danger">Delete for good</Button>
          <Label>Small, 28px, for an action inside a line</Label>
          <Button variant="primary" size="small">
            Save rule
          </Button>
          <Button size="small">
            <Undo2 aria-hidden />
            Undo
          </Button>
          <Button variant="tertiary" size="small">
            Skip
          </Button>
          <Label>Large, 44px, for a page’s own buttons</Label>
          <Button variant="primary" size="large">
            Explore all parts
          </Button>
          <Button size="large">
            GitHub
            <ArrowUpRight aria-hidden />
          </Button>
        </Stage>
      </Piece>

      <Piece
        title="Icon buttons"
        use="An icon with no words, quiet until the pointer is on it. Its name shows after a short rest, at once from the keyboard. In a row, the next name shows at once. The pointer can move onto the name, and Escape hides it."
        name="<IconButton label>"
      >
        <Stage>
          <ToolRow>
            <IconButton label="Copy">
              <Copy aria-hidden />
            </IconButton>
            <IconButton label="Good answer">
              <ThumbsUp aria-hidden />
            </IconButton>
            <IconButton label="Try again">
              <RotateCcw aria-hidden />
            </IconButton>
            <IconButton label="Attach a file">
              <Paperclip aria-hidden />
            </IconButton>
          </ToolRow>
        </Stage>
      </Piece>

      <Piece
        title="Copy"
        use="A key that copies: the same key as any other, with the same gap between icon and words. Under the pointer its two sheets slide a little apart. Pressed, the icon turns into a green check and the words change with it for a moment; the key keeps its width. A screen reader hears Copied. If the copy fails, nothing changes."
        name="<CopyButton text label>"
      >
        <Stage>
          <CopyButton text="npx shadcn@latest add @agent-parts/undo-window" label="Copy command" />
          <CopyButton text={`${SITE_URL}/undo-window/`} label="Copy link" size="small" variant="tertiary" />
          <CopyButton text="Refund Anna Keller €48.00" name="Copy answer" />
        </Stage>
      </Piece>

      <Piece
        title="Links"
        use="Words that go somewhere, or do something in place. The line under them goes full white under the pointer. In grey text the words light up too."
        name="<TextLink> or <LinkButton>"
      >
        <Stage>
          <p className="max-w-[420px] text-row leading-read text-ink">
            Read from <TextLink href="#links">invoice-0412.pdf</TextLink>, page 2.{' '}
            <span className="text-soft">
              Nothing matched your search. <LinkButton tone="soft">Clear the filters</LinkButton>
            </span>
          </p>
        </Stage>
      </Piece>

      <Piece
        title="Chips"
        use="A small raised key with a few words: a suggestion to send, a filter, an answer to pick. One that can be picked shows a plus; picked, it is pressed in and a check draws itself."
        name="<Chip picked icon>"
      >
        <Stage>
          <Label>Suggestions</Label>
          <Chip icon={<Sparkles />}>Summarise the thread</Chip>
          <Chip icon={<Sparkles />}>Draft a reply</Chip>
          <Label>To pick</Label>
          {FILTERS.map((filter) => (
            <Chip
              key={filter}
              picked={picked.includes(filter)}
              onClick={() =>
                setPicked((now) => (now.includes(filter) ? now.filter((one) => one !== filter) : [...now, filter]))
              }
            >
              {filter}
            </Chip>
          ))}
        </Stage>
      </Piece>

      <Piece
        title="Options"
        use="One of a few tiles to pick from: a time, a plan, a picture. Picked, it is pressed into the card with a check in its corner, never white: white stays the main key’s. A screen reader hears one choice of several, and the arrow keys move the pick."
        name="<OptionGroup> and <Option value>"
      >
        <Stage className="!block">
          <OptionGroup label="Time" value={time} onValueChange={setTime} className="grid grid-cols-4 gap-3">
            {TIMES.map((slot) => (
              <Option key={slot} value={slot}>
                {slot}
              </Option>
            ))}
          </OptionGroup>
        </Stage>
      </Piece>

      <Piece
        title="Pills"
        use="A short status in a card’s corner. Grey by default; green, amber or red once it means something."
        name="<Pill tone>"
      >
        <Stage>
          <Pill>3 of 12</Pill>
          <Pill tone="done">Done</Pill>
          <Pill tone="waiting">Needs you</Pill>
          <Pill tone="failed">Failed</Pill>
        </Stage>
      </Piece>

      <Piece
        title="Tabs"
        use="Tabs switch the view under them. The thumb slides to the tab you pick, as wide as its words. The arrow keys move between tabs, and Tab goes on into the view."
        name="<Tabs> and <TabPanel>"
      >
        <Stage className="!block">
          <Tabs id="ds-tabs" label="Answer views" items={TABS} value={tab} onChange={setTab} />
          <TabPanel id="ds-tabs" value={tab} className="mt-4 max-w-[480px] text-row leading-read text-soft">
            {TAB_TEXT[tab]}
          </TabPanel>
        </Stage>
      </Piece>

      <Piece
        title="Fields"
        use="A label over the field, with “(optional)” right after it when it may be left empty. A hint goes under the label or under the field. An error takes the hint’s place below and turns the edge amber."
        name="<Field label optional hint hintPosition error>"
      >
        <Stage className="!grid !items-start gap-6 sm:grid-cols-2">
          <Field label="Date" defaultValue="Thu 12 March" hint="From your calendar: the team’s free day" />
          <Field
            label="Needs"
            optional
            placeholder="Projector, whiteboard"
            hint="The agent asks the venue for these."
            hintPosition="above"
          />
          <Field
            label="Budget"
            prefix="€"
            inputMode="numeric"
            value={budget}
            onChange={(event) => setBudget(event.target.value)}
          />
          <Field label="Rule name" placeholder="Name this rule" error="Give the rule a name to save it." />
        </Stage>
      </Piece>

      <Piece
        title="Tick boxes, radios and switches"
        use="The whole row is the press target, and a screen reader hears a plain checkbox, radio or switch with its words. A tick draws itself on, a radio’s dot springs in, a switch’s knob slides over. Each one that can be pressed answers the pointer: a switch’s edge lights up and its knob grows a little. Something still missing turns amber, shakes once and takes the focus each time the person tries to go on, so a screen reader reads what is wrong."
        name="<Checkbox> <RadioGroup> <Radio> <Switch>"
      >
        <Stage className="!grid !items-start gap-8 sm:grid-cols-3">
          <div className="grid gap-3">
            <Checkbox
              label="All sources"
              checked={allSources}
              indeterminate={someSources}
              onCheckedChange={() =>
                setSources(allSources ? { docs: false, drive: false } : { docs: true, drive: true })
              }
            />
            <div className="grid gap-3 pl-7">
              <Checkbox
                label="Docs"
                subtext="412 files"
                checked={sources.docs}
                onCheckedChange={(docs) => setSources((now) => ({ ...now, docs }))}
              />
              <Checkbox
                label="Drive"
                subtext="Shared with the team"
                checked={sources.drive}
                onCheckedChange={(drive) => setSources((now) => ({ ...now, drive }))}
              />
            </div>
            <Checkbox label="Old runs" subtext="Kept by the admin" defaultChecked disabled />
          </div>
          <RadioGroup label="When it runs" value={when} onValueChange={setWhen}>
            <Radio value="morning" label="Every morning" subtext="At 8:00, before the team starts" />
            <Radio value="monday" label="Every Monday" />
            <Radio value="asked" label="Only when I ask" />
          </RadioGroup>
          <div className="grid gap-4">
            <Switch placement="end" label="Ask before sending" defaultChecked />
            <Switch placement="end" label="Run on weekends" />
            <Switch placement="end" label="Shared with the team" subtext="Only the owner changes it" disabled />
          </div>
          <div className="grid gap-3 sm:col-span-3">
            <Checkbox
              label="Share the summary with the team"
              checked={agreed}
              onCheckedChange={setAgreed}
              error={tries > 0 && !agreed ? 'Tick this to send the summary.' : undefined}
              shake={tries}
            />
            <div>
              <Button size="small" onClick={() => setTries((now) => now + 1)}>
                Send summary
              </Button>
            </div>
          </div>
        </Stage>
      </Piece>

      <Piece
        title="Menus"
        use="A key that opens a short list of actions, over everything, so a card never cuts it off. From the keyboard the first action has the focus; the arrow keys and a first letter move it, and Escape gives it back to the key. A hairline splits groups, a shortcut at the right is read after the name, and red is kept for what can’t be taken back."
        name="<Menu label items>"
      >
        <Stage>
          <Menu
            label="Actions"
            items={[
              {
                id: 'edit',
                label: 'Edit rule',
                icon: <KitIcons.PencilIcon />,
                hint: 'E',
                onSelect: () => setDid('Edit rule'),
              },
              { id: 'share', label: 'Share', icon: <KitIcons.ShareIcon />, onSelect: () => setDid('Share') },
              { id: 'archive', label: 'Archive', icon: <KitIcons.ArchiveIcon />, onSelect: () => setDid('Archive') },
              { id: 'line', line: true },
              {
                id: 'delete',
                label: 'Delete for good',
                icon: <KitIcons.TrashIcon />,
                tone: 'danger',
                onSelect: () => setDid('Delete for good'),
              },
            ]}
          />
          <Menu
            label="More"
            icon={<MoreHorizontal aria-hidden />}
            items={[
              { id: 'again', label: 'Try again', icon: <KitIcons.RetryIcon />, onSelect: () => setDid('Try again') },
              { id: 'copy', label: 'Copy answer', icon: <KitIcons.CopyIcon />, onSelect: () => setDid('Copy answer') },
              { id: 'report', label: 'Report a problem', disabled: true },
            ]}
          />
          <span className="text-note text-faint" role="status">
            Last picked: {did}
          </span>
        </Stage>
      </Piece>

      <Piece
        title="Popovers"
        use="A small panel a key opens, over everything: why the agent did something, a setting or two. It takes the focus while open. Escape or a press outside closes it."
        name="<Popover label title>"
      >
        <Stage>
          <Popover label="Why this answer?" title="Why this answer" look={{ variant: 'tertiary', size: 'small' }}>
            The order is 41 days old, inside the 60-day window, and the carrier scanned the box back on Tuesday.
          </Popover>
          <Popover label="About this check" title="Checked by rule" icon={<Info aria-hidden />}>
            <span className="block">Refunds over €500 wait for a person.</span>
            <span className="mt-3 block">
              <LinkButton tone="soft">Edit the rule</LinkButton>
            </span>
          </Popover>
        </Stage>
      </Piece>

      <Piece
        title="Expandable rows"
        use="A row that opens to show more under it. The chevron turns, the room opens, and what is inside fades in. Stacked rows share a hairline."
        name="<Disclosure summary hint>"
      >
        <Stage className="!block">
          <div className="kit-card">
            <Disclosure summary="What the agent read" hint="3 files" defaultOpen>
              Order 4421, the returns policy and the carrier’s scan from Tuesday.
            </Disclosure>
            <Disclosure summary="What it skipped" hint="1 file">
              An older invoice, because it was for another order.
            </Disclosure>
            <Disclosure summary="How sure it is">
              Sure about the dates; less sure the box was unopened, so it asked the warehouse.
            </Disclosure>
          </div>
        </Stage>
      </Piece>

      <Piece
        title="Segmented and meter"
        use="Pick one of two to four on a sunk track. A meter is a reading, so it never looks like a key; a screen reader hears a meter, or a progress bar when it says how far a task has got."
        name="<Segmented> and <Meter>"
      >
        <Stage className="!grid gap-5 sm:grid-cols-2">
          <Segmented label="View" options={VIEWS} value={view} onChange={setView} />
          <div className="grid gap-2">
            <Meter label="Spent of the limit" value={share} />
            <div className="flex items-center justify-between text-note text-faint">
              <span className="tabular-nums">{Math.round(share * 100)}% of €10.00</span>
              <LinkButton tone="soft" onClick={() => setShare((now) => (now >= 0.8 ? 0.12 : now + 0.2))}>
                Spend more
              </LinkButton>
            </div>
          </div>
        </Stage>
      </Piece>

      <Piece
        title="Busy keys"
        use="A key that started something waits in place: its words sink away and a spinner drops in, the key keeping its size. Another press does nothing until the work ends, and a screen reader hears it is busy. Pass busy only to keys that wait."
        name="<Button busy>"
      >
        <Stage>
          <BusyDemo />
        </Stage>
      </Piece>

      <Piece
        title="Spinner"
        use="Eight bars fading in turn, in the colour and size of the words beside it. Alone it says what is loading to a screen reader; next to words that say it, it stays quiet. With motion turned down the bars hold still."
        name="<Spinner label>"
      >
        <Stage>
          <SpinnerDemo />
        </Stage>
      </Piece>

      <Piece
        title="Working words"
        use="For words that name what is under way: Connecting, Reading Billing. A band of light crosses them in their own colour, rests, and comes round again. Turned off, they are plain words. With motion turned down they are plain from the start."
        name="<Shimmer on>"
      >
        <Stage>
          <ShimmerDemo />
        </Stage>
      </Piece>

      <Piece
        title="Loader"
        use="For one thing the agent waits on: a light runs round the edge of its tile, thin at the tail and wider at the end. Put it last in any box with position: relative. It comes in white or the voice’s colours, as one light or two, for tiles of 26, 36 and 60px. The words beside it say what is under way, and carry the shimmer."
        name="<Loader on tone lights size>"
      >
        <Stage>
          <LoaderDemo />
        </Stage>
      </Piece>

      <Piece
        title="Corner glow"
        use="For a card an agent is working in on its own, or one it has made ready that waits for your press. Part of the card’s edge is lit round one corner, and a grainy light comes off it in slow waves, never the same wave twice in a row. Put it in any card; one on a screen is enough. With motion turned down it holds still. Make your own here and copy it."
        name="<CornerGlow on corner colours>"
      >
        <Stage>
          <GlowMaker voice={GLOW_VOICE.map((hue) => kit[`--kit-hue-${hue}`] ?? '')} />
        </Stage>
      </Piece>

      <Piece
        title="Light"
        use="For the one press that sends something out or settles it: an email, a payment, a booking. Until the press the card may wear the corner glow. Nothing is coloured while it goes. The moment it is done, one wide wave rises from the key across the card and sinks: that is the confirmation. What fails gets none, and with motion turned down there is none."
        name="kit-light"
      >
        <Stage className="justify-center">
          <LightDemo />
        </Stage>
      </Piece>

      <Piece
        title="Finished card"
        use="For a card whose work is over: sent, saved, applied. It folds into one row that says what was done, with the light behind it, and its keys go. A press on the row opens what the card held. A key that takes it back, Undo or Change, stands at the row’s end. The keyboard goes to the row, and back to the key that was pressed when it is taken back."
        name="<Finished done words note action>"
      >
        <Stage className="justify-center">
          <FinishedDemo />
        </Stage>
      </Piece>

      <Piece
        title="Loading and reveal"
        use="Bones hold the room of what is loading, each as tall as the line it stands for, with a slow light through them. When the content comes, the two fade across each other in one spot, so nothing moves, and the light stops. A load quicker than 150ms never shows bones at all. A screen reader hears Loading once, then the content."
        name="<SkeletonReveal>, <Skeleton> and useDelayedLoading"
      >
        <Stage>
          <RevealDemo />
        </Stage>
      </Piece>

      <Piece
        title="Rolling numbers"
        use="A number that changes in place: only the figures that changed roll, up when it grows, down when it falls, one after another. Figures keep one width, so nothing beside it moves. A screen reader reads the whole number, and the part says the change once in its status line."
        name="<RollingNumber value>"
      >
        <Stage>
          <RollDemo />
        </Stage>
      </Piece>

      <Piece
        title="Windows"
        use="A window over the page for a choice that needs all of someone’s attention. A card grows in from the middle and leaves the same way; on a phone it is a sheet from the foot of the screen. A panel slides in from the right, and a panel opened from it stacks on top while the one behind steps back. The focus moves in, Tab stays inside, and Escape, a press on the dim or the close key shut it, giving the focus back. While a request runs, nothing closes it."
        name="<Dialog kind icon tone busy>"
      >
        <Stage>
          <DialogDemo />
        </Stage>
      </Piece>

      <Piece
        title="Notes"
        use="A short note at the foot of the window that something happened. A new one rises over the last, which steps back; under the pointer or the keyboard the pile opens and every clock stops. Notes go by themselves after 4s. One that needs a look or failed stays until it is closed and dims the page behind it. A screen reader hears each note once, a failure at once."
        name="toast() and <Toaster>"
      >
        <Stage>
          <ToastDemo />
        </Stage>
      </Piece>

      <Piece
        title="Putting in order"
        use="Drag a row by its grip: it lifts, the others glide out of its way over the slot where it will land, and Escape puts it back. From the keyboard the arrow keys, Home and End on a grip move its row at once. A screen reader hears every step with the row’s name and place."
        name="<SortableList>"
      >
        <Stage>
          <SortDemo />
        </Stage>
      </Piece>

      <Piece
        title="Picked bar"
        use="The bar for what is picked in a list: how many, what can be done with them, and a key to unpick them all. It rises in at the foot of the list’s box with the first pick and sinks away with the last; the count rolls. A screen reader hears the count each time it changes."
        name="<PickedBar count onClear>"
      >
        <Stage>
          <PickedDemo />
        </Stage>
      </Piece>

      <h2 className={HEADING}>Icons</h2>
      <p className={`mt-3 ${TEXT}`}>
        Things are filled: files, people, money, mail, and every action in a menu. What is cut out of a shape lets the
        tile behind show through. Controls stay plain lines from <Mono>lucide-react</Mono>: 16px in a key, 14px in a
        small key or a chip, 12px in a pill.
      </p>
      <div className="mt-5 grid grid-cols-3 gap-2 rounded-card bg-stage p-6 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.03)] sm:grid-cols-5 sm:p-8 lg:grid-cols-7">
        {ICONS.map(([name, Icon]) => (
          <div key={name} className="flex flex-col items-center gap-2 rounded-key px-1 py-3">
            <span className="grid h-10 w-10 place-items-center rounded-field bg-chip text-ink">
              <Icon width={20} height={20} />
            </span>
            <span className="max-w-full truncate font-mono text-tiny text-faint">{name.replace(/Icon$/, '')}</span>
          </div>
        ))}
      </div>

      <h2 className={HEADING}>Focus</h2>
      <p className={`mt-3 ${TEXT}`}>
        Press Tab on this page. Every piece you can press shows the same ring, 2px of half white with 2px of air, and
        only from the keyboard, never on a click. A tick box, radio or switch draws it round the control, not the words.
        Rows in a list and tabs on a track draw it inside their edge. A field brightens its own edge instead. Menus,
        popovers and windows take the focus when they open and give it back to their key when they close.
      </p>

      <Piece
        title="All together"
        use="A card made only of kit pieces: a title with a pill, a detail, chips and two keys."
        name="<Card>"
      >
        <Stage className="justify-center">
          <div className="kit-card">
            <div className="flex items-center justify-between gap-3">
              <div className="text-title font-semibold leading-6 tracking-title">Refund request</div>
              <Pill tone="waiting">Needs you</Pill>
            </div>
            <p className="mt-0.5 text-detail leading-detail text-soft">Anna Keller, €48.00, bought 41 days ago</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Chip picked={false}>Note the reason</Chip>
              <Chip picked>Email her</Chip>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <Button>Decline</Button>
              <Button variant="primary">Refund</Button>
            </div>
          </div>
        </Stage>
      </Piece>
      <Toaster />
    </div>
  );
}
