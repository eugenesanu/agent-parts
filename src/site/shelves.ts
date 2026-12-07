import type { ComponentType, SVGProps } from 'react';
import {
  BulbIcon,
  CardsIcon,
  ChatIcon,
  ClipboardCheckIcon,
  FlowIcon,
  MicIcon,
  PulseIcon,
  SheetIcon,
  SlidersIcon,
} from '@/parts/kit/icons';

export interface ShelfItem {
  name: string;
  slug: string;
}

export interface Shelf {
  name: string;
  /** The filled icon on the shelf's tile in the sidebar. */
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  items: ShelfItem[];
}

export const SHELVES: Shelf[] = [
  {
    name: 'Chat',
    icon: ChatIcon,
    items: [
      { name: 'Prompt box', slug: 'prompt-box' },
      { name: 'Agent picker', slug: 'agent-picker' },
      { name: 'Suggestion chips', slug: 'suggestion-chips' },
      { name: 'Clarifying question', slug: 'clarifying-question' },
      { name: 'Streamed answer', slug: 'streamed-answer' },
      { name: 'Answer actions', slug: 'answer-actions' },
      { name: 'Edit and resend', slug: 'edit-and-resend' },
      { name: 'Failed answer', slug: 'failed-answer' },
      { name: 'Commands and mentions', slug: 'commands-and-mentions' },
      { name: 'Reply to a line', slug: 'reply-to-a-line' },
      { name: 'Memory notice', slug: 'memory-notice' },
      { name: 'Side panel', slug: 'side-panel' },
    ],
  },
  {
    name: 'Voice',
    icon: MicIcon,
    items: [
      { name: 'Talk to type', slug: 'talk-to-type' },
      { name: 'Heard it right?', slug: 'heard-it-right' },
      { name: 'Voice session', slug: 'voice-session' },
      { name: 'Read back before acting', slug: 'read-back-before-acting' },
      { name: 'Listen in and take over', slug: 'listen-in-and-take-over' },
      { name: 'After the call', slug: 'after-the-call' },
    ],
  },
  {
    name: 'Working',
    icon: PulseIcon,
    items: [
      { name: 'Thinking line', slug: 'thinking-line' },
      { name: 'Plan that ticks off', slug: 'plan-that-ticks-off' },
      { name: 'Tool call', slug: 'tool-call' },
      { name: 'Long-run progress', slug: 'long-run-progress' },
    ],
  },
  {
    name: 'Answers',
    icon: BulbIcon,
    items: [
      { name: 'Source-linked claims', slug: 'source-linked-claims' },
      { name: 'Low-confidence highlight', slug: 'low-confidence-highlight' },
      { name: 'Decide first, then reveal', slug: 'decide-first' },
      { name: 'Chart answer', slug: 'chart-answer' },
      { name: 'Show the math', slug: 'show-the-math' },
      { name: 'Found for you', slug: 'found-for-you' },
    ],
  },
  {
    name: 'Results',
    icon: CardsIcon,
    items: [
      { name: 'Draft to send', slug: 'draft-to-send' },
      { name: 'Options side by side', slug: 'options-side-by-side' },
      { name: 'Small form in chat', slug: 'form-in-chat' },
      { name: 'Pick a time', slug: 'pick-a-time' },
      { name: 'Order summary', slug: 'order-summary' },
      { name: 'Record card', slug: 'record-card' },
      { name: 'Generated images', slug: 'generated-images' },
      { name: 'File made', slug: 'file-made' },
      { name: 'Code change', slug: 'code-change' },
      { name: 'Files edited', slug: 'files-edited' },
      { name: 'Map and places', slug: 'map-and-places' },
      { name: 'Scheduled task', slug: 'scheduled-task' },
    ],
  },
  {
    name: 'Checks',
    icon: ClipboardCheckIcon,
    items: [
      { name: 'Risk-tiered approval', slug: 'risk-tiered-approval' },
      { name: 'Critical alert', slug: 'critical-alert' },
      { name: 'Dry-run preview', slug: 'dry-run-preview' },
      { name: 'Sample before scale', slug: 'sample-before-scale' },
      { name: 'Masked before sending', slug: 'masked-before-sending' },
      { name: 'Named reviewer', slug: 'named-reviewer' },
      { name: 'Undo window', slug: 'undo-window' },
      { name: 'What changed', slug: 'what-changed' },
      { name: 'Review findings', slug: 'review-findings' },
      { name: 'Checklist review', slug: 'checklist-review' },
      { name: 'Evidence beside verdict', slug: 'evidence-beside-verdict' },
      { name: 'Document annotations', slug: 'document-annotations' },
      { name: 'Fill from a file', slug: 'fill-from-a-file' },
      { name: 'Read a receipt', slug: 'read-a-receipt' },
      { name: 'Review coverage', slug: 'review-coverage' },
      { name: 'Approval inbox', slug: 'approval-inbox' },
      { name: 'While you were away', slug: 'while-you-were-away' },
    ],
  },
  {
    name: 'Workflows',
    icon: FlowIcon,
    items: [
      { name: 'Failed step', slug: 'failed-step' },
      { name: 'Step states', slug: 'step-states' },
      { name: 'Run timeline', slug: 'run-timeline' },
      { name: 'Agents in parallel', slug: 'agents-in-parallel' },
      { name: 'Agent handoff', slug: 'agent-handoff' },
      { name: 'Hand over to a person', slug: 'hand-over' },
      { name: 'Stop to a safe state', slug: 'stop-to-a-safe-state' },
    ],
  },
  {
    name: 'Control',
    icon: SlidersIcon,
    items: [
      { name: 'Autonomy dial', slug: 'autonomy-dial' },
      { name: 'Autonomy rail', slug: 'autonomy-rail' },
      { name: 'Tool permissions', slug: 'tool-permissions' },
      { name: 'Spend limit', slug: 'spend-limit' },
      { name: 'Confidence threshold', slug: 'confidence-threshold' },
      { name: 'Connect a source', slug: 'connect-a-source' },
      { name: 'Take the wheel', slug: 'take-the-wheel' },
      { name: 'Teach it a rule', slug: 'teach-a-rule' },
    ],
  },
  {
    name: 'Data',
    icon: SheetIcon,
    items: [{ name: 'Data table', slug: 'data-table' }],
  },
];
