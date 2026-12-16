'use client';

import { useEffect, useRef, useState } from 'react';

import { ArchiveIcon, DocIcon, MailIcon, PersonCardIcon, ReceiptIcon, TrashIcon } from '@/parts/kit/icons';
import {
  Button,
  Checkbox,
  CornerGlow,
  Dialog,
  Finished,
  Loader,
  PickedBar,
  RollingNumber,
  Shimmer,
  Skeleton,
  SkeletonReveal,
  SortableList,
  Spinner,
  toast,
  useDelayedLoading,
} from '@/parts/kit/ui';

/** A timer that a later call, or leaving the page, cancels. */
function useLater() {
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  return (run: () => void, ms: number) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(run, ms);
  };
}

export function BusyDemo() {
  const [saving, setSaving] = useState(false);
  const [sending, setSending] = useState(false);
  const later = useLater();
  const laterToo = useLater();
  return (
    <>
      <Button
        variant="primary"
        busy={saving}
        onClick={() => {
          setSaving(true);
          later(() => {
            setSaving(false);
            toast('Rule saved', { tone: 'done' });
          }, 1600);
        }}
      >
        Save rule
      </Button>
      <Button
        busy={sending}
        onClick={() => {
          setSending(true);
          laterToo(() => {
            setSending(false);
            toast('Report sent', { detail: 'To the finance team, 4 people.', tone: 'done' });
          }, 2200);
        }}
      >
        Send report
      </Button>
    </>
  );
}

export function LightDemo() {
  const [state, setState] = useState<'draft' | 'sending' | 'sent'>('draft');
  const later = useLater();
  const send = () => {
    if (state !== 'draft') return;
    setState('sending');
    later(() => {
      setState('sent');
      later(() => setState('draft'), 2400);
    }, 1600);
  };
  return (
    <div className="kit-card relative isolate">
      <CornerGlow on={state === 'draft'} />
      <span className="kit-light" data-on={state === 'sent'} aria-hidden />
      <div className="text-title font-semibold leading-6 tracking-title">Weekly report</div>
      <p className="mt-0.5 text-detail leading-detail text-soft">To the finance team, 4 people</p>
      <p className="mt-4 text-row leading-read">
        Refunds are down a third since Monday. Two invoices still wait for an answer, and both are on your list.
      </p>
      <Button variant="primary" wide className="mt-5" aria-busy={state === 'sending'} onClick={send}>
        {{ draft: 'Send', sending: 'Sending…', sent: 'Sent' }[state]}
      </Button>
    </div>
  );
}

export function FinishedDemo() {
  const [sent, setSent] = useState(false);
  return (
    <div className="kit-card relative isolate">
      <CornerGlow on={!sent} />
      <Finished
        done={sent}
        words="Report sent"
        note="to 4 people"
        action={
          <Button size="small" onClick={() => setSent(false)}>
            Undo
          </Button>
        }
      >
        <div className="text-title font-semibold leading-6 tracking-title">Weekly report</div>
        <p className="mt-0.5 text-detail leading-detail text-soft">To the finance team</p>
        <p className="mt-4 text-row leading-read">
          Refunds are down a third since Monday. Two invoices still wait for an answer, and both are on your list.
        </p>
        <div className="kit-finished-until pt-5">
          <Button variant="primary" wide onClick={() => setSent(true)}>
            Send
          </Button>
        </div>
      </Finished>
    </div>
  );
}

export function SpinnerDemo() {
  return (
    <>
      <Spinner label="Loading runs" />
      <span className="inline-flex items-center gap-2 text-detail leading-detail text-soft">
        <Spinner size={14} />
        Reading Billing
      </span>
      <Button size="small" busy>
        Save
      </Button>
    </>
  );
}

export function ShimmerDemo() {
  const [on, setOn] = useState(true);
  return (
    <>
      <Shimmer on={on} className="text-title leading-title">
        {on ? 'Connecting' : 'Connected'}
      </Shimmer>
      <Shimmer on={on} className="text-detail leading-detail">
        {on ? 'Reading Billing' : 'Read 14 invoices'}
      </Shimmer>
      <Button size="small" className="ml-auto" onClick={() => setOn((now) => !now)}>
        {on ? 'Finish' : 'Start again'}
      </Button>
    </>
  );
}

const TILES = [
  { size: 'small', className: 'h-[26px] w-[26px] rounded-pill [&>svg:first-child]:h-3.5 [&>svg:first-child]:w-3.5' },
  { size: 'medium', className: 'h-9 w-9 rounded-field [&>svg:first-child]:h-[18px] [&>svg:first-child]:w-[18px]' },
  { size: 'large', className: 'h-[60px] w-[60px] rounded-panel [&>svg:first-child]:h-7 [&>svg:first-child]:w-7' },
] as const;

const LOOKS = [
  { name: 'White', tone: 'white', lights: 1 },
  { name: 'Colour', tone: 'colour', lights: 1 },
  { name: 'Two lights', tone: 'colour', lights: 2 },
] as const;

export function LoaderDemo() {
  const [on, setOn] = useState(true);
  return (
    <div className="grid w-full gap-6">
      <div className="grid gap-6 sm:grid-cols-3">
        {LOOKS.map(({ name, tone, lights }) => (
          <div key={name} className="grid gap-3">
            <span className="text-note text-faint">{name}</span>
            <div className="flex items-center gap-4">
              {TILES.map(({ size, className }) => (
                <span key={size} className={`relative grid place-items-center bg-tint text-ink ${className}`}>
                  <PersonCardIcon />
                  <Loader on={on} tone={tone} lights={lights} size={size} />
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
      <Button size="small" className="justify-self-start" onClick={() => setOn((now) => !now)}>
        {on ? 'Finish' : 'Start again'}
      </Button>
    </div>
  );
}

const RUNS = [
  { name: 'Morning refunds', detail: '14 invoices, all paid', time: '08:02', icon: <ReceiptIcon /> },
  { name: 'Weekly report', detail: 'Sent to the team', time: 'Mon', icon: <DocIcon /> },
  { name: 'Inbox sort', detail: '42 mails filed', time: 'Yesterday', icon: <MailIcon /> },
];

function RunBones() {
  return (
    <div className="grid gap-4">
      {RUNS.map((run) => (
        <div key={run.name} className="flex items-center gap-3">
          <Skeleton shape="block" width={36} height={36} style={{ borderRadius: 'var(--kit-radius-field)' }} />
          <div className="grid min-w-0 flex-1">
            <Skeleton line="row" width="55%" />
            <Skeleton line="detail" width="38%" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function RevealDemo() {
  const [loading, setLoading] = useState(false);
  const [took, setTook] = useState('');
  const later = useLater();
  // A reload: content is on screen already, so a load quicker than this never swaps it for bones.
  const bones = useDelayedLoading(loading, 150);
  const load = (ms: number) => {
    setLoading(true);
    setTook('');
    later(() => {
      setLoading(false);
      setTook(ms < 150 ? `Loaded in ${ms}ms: too quick for bones.` : `Loaded in ${ms / 1000}s.`);
    }, ms);
  };
  return (
    <div className="grid w-full gap-4 sm:grid-cols-[minmax(0,420px)_1fr] sm:items-start">
      <div className="kit-card">
        <div className="text-title font-semibold leading-6 tracking-title">Last runs</div>
        <SkeletonReveal loading={bones} skeleton={<RunBones />} loadingLabel="Loading runs" className="mt-4">
          <div className="grid gap-4">
            {RUNS.map((run) => (
              <div key={run.name} className="flex items-center gap-3">
                <span className="grid h-9 w-9 flex-shrink-0 place-items-center rounded-field bg-chip [&>svg]:h-[18px] [&>svg]:w-[18px]">
                  {run.icon}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-row font-medium leading-5">{run.name}</div>
                  <div className="text-detail leading-detail text-soft">{run.detail}</div>
                </div>
                <span className="text-note leading-detail text-faint">{run.time}</span>
              </div>
            ))}
          </div>
        </SkeletonReveal>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button size="small" onClick={() => load(1400)}>
          Reload, slow
        </Button>
        <Button size="small" onClick={() => load(90)}>
          Reload, quick
        </Button>
        <span className="w-full text-note leading-detail text-faint" role="status">
          {took}
        </span>
      </div>
    </div>
  );
}

const euros = (cents: number) =>
  `€${(cents / 100).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export function RollDemo() {
  const [cents, setCents] = useState(120450);
  const [said, setSaid] = useState('');
  const change = (by: number) => {
    const next = Math.max(0, cents + by);
    setCents(next);
    setSaid(`Refunded this month: ${euros(next)}`);
  };
  return (
    <div className="grid gap-4">
      <div>
        <div className="text-detail leading-detail text-soft">Refunded this month</div>
        <div className="mt-1 text-big font-semibold leading-10 tracking-display">
          <RollingNumber value={euros(cents)} />
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button size="small" onClick={() => change(4800)}>
          Refund €48.00
        </Button>
        <Button size="small" onClick={() => change(-4800)}>
          Take one back
        </Button>
        <Button size="small" onClick={() => change(91275)}>
          Refund €912.75
        </Button>
      </div>
      <span role="status" className="kit-sr">
        {said}
      </span>
    </div>
  );
}

export function DialogDemo() {
  const [confirm, setConfirm] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [details, setDetails] = useState(false);
  const [invoice, setInvoice] = useState(false);
  const later = useLater();
  const remove = () => {
    setDeleting(true);
    later(() => {
      setDeleting(false);
      setConfirm(false);
      toast('Rule deleted', {
        detail: 'Refunds over €500 no longer wait for you.',
        action: { label: 'Undo', onPress: () => toast('Rule back', { tone: 'done' }) },
      });
    }, 1500);
  };
  return (
    <>
      <Button variant="danger" onClick={() => setConfirm(true)}>
        Delete rule
      </Button>
      <Button onClick={() => setDetails(true)}>Run details</Button>
      <Dialog
        open={confirm}
        onOpenChange={setConfirm}
        icon={<TrashIcon />}
        tone="failed"
        title="Delete “Refunds over €500”?"
        description="Big refunds will go through without you. Past runs stay as they are."
        busy={deleting}
        footer={
          <>
            <Button
              variant="tertiary"
              aria-disabled={deleting || undefined}
              onClick={() => !deleting && setConfirm(false)}
            >
              Keep it
            </Button>
            <Button variant="danger" busy={deleting} onClick={remove}>
              Delete for good
            </Button>
          </>
        }
      />
      <Dialog
        kind="panel"
        open={details}
        onOpenChange={setDetails}
        title="Morning refunds"
        description="Ran today at 08:02, took 41s"
        footer={<Button onClick={() => setDetails(false)}>Done</Button>}
      >
        <p className="m-0">The agent read 14 invoices from Billing and paid each one back to the card it came from.</p>
        <div className="mt-4 grid gap-2">
          {['0412', '0413', '0417'].map((number) => (
            <div key={number} className="flex items-center justify-between gap-3 rounded-key bg-tint px-3 py-2">
              <span className="text-row font-medium leading-5 text-ink">Invoice {number}</span>
              <Button size="small" variant="tertiary" onClick={() => setInvoice(true)}>
                Open
              </Button>
            </div>
          ))}
        </div>
      </Dialog>
      <Dialog
        kind="panel"
        open={invoice}
        onOpenChange={setInvoice}
        title="Invoice 0412"
        description="Anna Keller, €48.00"
        footer={<Button onClick={() => setInvoice(false)}>Back</Button>}
      >
        <p className="m-0">
          Paid on 12 February by card. The box came back unopened on Tuesday, so the agent paid it back in full.
        </p>
      </Dialog>
    </>
  );
}

export function ToastDemo() {
  return (
    <>
      <Button size="small" onClick={() => toast('Rule saved', { tone: 'done' })}>
        Saved
      </Button>
      <Button
        size="small"
        onClick={() =>
          toast('3 runs archived', {
            action: { label: 'Undo', onPress: () => toast('3 runs back', { tone: 'done' }) },
          })
        }
      >
        With undo
      </Button>
      <Button
        size="small"
        onClick={() => toast('A refund over €500', { tone: 'waiting', detail: 'It waits for you in Approvals.' })}
      >
        Needs you
      </Button>
      <Button
        size="small"
        onClick={() =>
          toast('The report didn’t send', { tone: 'failed', detail: 'Billing didn’t answer. Try again in a minute.' })
        }
      >
        Failed
      </Button>
    </>
  );
}

const FIRST_STEPS = [
  { id: 'order', label: 'Find the order' },
  { id: 'policy', label: 'Read the returns policy' },
  { id: 'scan', label: 'Check the carrier’s scan' },
  { id: 'reply', label: 'Write the answer' },
];

export function SortDemo() {
  const [steps, setSteps] = useState(FIRST_STEPS);
  return (
    <div className="kit-card !p-2">
      <SortableList
        label="Steps, in the order the agent takes them"
        items={steps}
        itemId={(step) => step.id}
        itemLabel={(step) => step.label}
        onReorder={setSteps}
      >
        {(step) => (
          <span className="flex items-center justify-between gap-3">
            <span className="text-row font-medium leading-5">{step.label}</span>
            <span className="text-note leading-detail text-faint tabular-nums">{steps.indexOf(step) + 1}</span>
          </span>
        )}
      </SortableList>
    </div>
  );
}

const MAILS = [
  { id: 'm1', subject: 'Where is my parcel?', from: 'Anna Keller' },
  { id: 'm2', subject: 'Refund for order 4421', from: 'Tom Byrne' },
  { id: 'm3', subject: 'Wrong size sent', from: 'Lea Martin' },
  { id: 'm4', subject: 'Invoice for March', from: 'Billing' },
  { id: 'm5', subject: 'Can I change the address?', from: 'Sam Ortiz' },
  { id: 'm6', subject: 'Box came damaged', from: 'Nina Haas' },
  { id: 'm7', subject: 'Thank you!', from: 'Ola Berg' },
];

export function PickedDemo() {
  const [mails, setMails] = useState(MAILS);
  const [picked, setPicked] = useState<string[]>([]);
  const archive = () => {
    const gone = mails.filter((mail) => picked.includes(mail.id));
    setMails((now) => now.filter((mail) => !picked.includes(mail.id)));
    setPicked([]);
    toast(gone.length === 1 ? '1 mail archived' : `${gone.length} mails archived`, {
      action: {
        label: 'Undo',
        onPress: () => setMails((now) => MAILS.filter((mail) => now.includes(mail) || gone.includes(mail))),
      },
    });
  };
  return (
    <div className="relative h-[300px] w-full max-w-[420px] overflow-y-auto overscroll-contain rounded-card bg-surface shadow-[var(--kit-shadow-card)]">
      <div className="grid gap-3 px-5 pb-24 pt-5">
        {mails.map((mail) => (
          <Checkbox
            key={mail.id}
            label={mail.subject}
            subtext={mail.from}
            checked={picked.includes(mail.id)}
            onCheckedChange={(on) => setPicked((now) => (on ? [...now, mail.id] : now.filter((id) => id !== mail.id)))}
          />
        ))}
        {mails.length === 0 && <p className="m-0 text-detail leading-detail text-soft">Nothing left to sort.</p>}
      </div>
      <PickedBar count={picked.length} onClear={() => setPicked([])}>
        <Button size="small" onClick={archive}>
          <ArchiveIcon aria-hidden />
          Archive
        </Button>
      </PickedBar>
    </div>
  );
}
