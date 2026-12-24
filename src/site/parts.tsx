'use client';

import dynamic from 'next/dynamic';
import type { ComponentType } from 'react';

import { setPreloadPart } from './preload';

const LOADERS: Record<string, () => Promise<unknown>> = {};

// Each import stays written inside its dynamic() call: Next reads it there to send the part's CSS with the page's HTML.
function loader<T>(slug: string, load: () => Promise<T>) {
  LOADERS[slug] = load;
  return load;
}

const AgentHandoffDemo = dynamic(
  loader('agent-handoff', () => import('@/parts/agent-handoff/demo').then((mod) => mod.AgentHandoffDemo)),
);
const AnswerActionsDemo = dynamic(
  loader('answer-actions', () => import('@/parts/answer-actions/demo').then((mod) => mod.AnswerActionsDemo)),
);
const ApprovalInboxDemo = dynamic(
  loader('approval-inbox', () => import('@/parts/approval-inbox/demo').then((mod) => mod.ApprovalInboxDemo)),
);
const AutonomyDialDemo = dynamic(
  loader('autonomy-dial', () => import('@/parts/autonomy-dial/demo').then((mod) => mod.AutonomyDialDemo)),
);
const AutonomyRailDemo = dynamic(
  loader('autonomy-rail', () => import('@/parts/autonomy-dial/demo').then((mod) => mod.AutonomyRailDemo)),
);
const ChartAnswerDemo = dynamic(
  loader('chart-answer', () => import('@/parts/chart-answer/demo').then((mod) => mod.ChartAnswerDemo)),
);
const ChecklistReviewDemo = dynamic(
  loader('checklist-review', () => import('@/parts/checklist-review/demo').then((mod) => mod.ChecklistReviewDemo)),
);
const ClarifyingQuestionDemo = dynamic(
  loader('clarifying-question', () =>
    import('@/parts/clarifying-question/demo').then((mod) => mod.ClarifyingQuestionDemo),
  ),
);
const ConnectSourcesDemo = dynamic(
  loader('connect-a-source', () => import('@/parts/connect-sources/demo').then((mod) => mod.ConnectSourcesDemo)),
);
const ConfidenceFaderDemo = dynamic(
  loader('confidence-threshold', () => import('@/parts/confidence-fader/demo').then((mod) => mod.ConfidenceFaderDemo)),
);
const DecideFirstDemo = dynamic(
  loader('decide-first', () => import('@/parts/decide-first/demo').then((mod) => mod.DecideFirstDemo)),
);
const DocNotesDemo = dynamic(
  loader('document-annotations', () => import('@/parts/doc-notes/demo').then((mod) => mod.DocNotesDemo)),
);
const DryRunDemo = dynamic(
  loader('dry-run-preview', () => import('@/parts/dry-run/demo').then((mod) => mod.DryRunDemo)),
);
const FormFillDemo = dynamic(
  loader('fill-from-a-file', () => import('@/parts/form-fill/demo').then((mod) => mod.FormFillDemo)),
);
const FoundForYouDemo = dynamic(
  loader('found-for-you', () => import('@/parts/found-for-you/demo').then((mod) => mod.FoundForYouDemo)),
);
const HandOverDemo = dynamic(
  loader('hand-over', () => import('@/parts/hand-over/demo').then((mod) => mod.HandOverDemo)),
);
const EvidencePaneDemo = dynamic(
  loader('evidence-beside-verdict', () => import('@/parts/evidence-pane/demo').then((mod) => mod.EvidencePaneDemo)),
);
const LongRunDemo = dynamic(
  loader('long-run-progress', () => import('@/parts/long-run/demo').then((mod) => mod.LongRunDemo)),
);
const LowConfidenceDemo = dynamic(
  loader('low-confidence-highlight', () => import('@/parts/low-confidence/demo').then((mod) => mod.LowConfidenceDemo)),
);
const PlanDemo = dynamic(loader('plan-that-ticks-off', () => import('@/parts/plan/demo').then((mod) => mod.PlanDemo)));
const AgentPickerDemo = dynamic(
  loader('agent-picker', () => import('@/parts/agent-picker/demo').then((mod) => mod.AgentPickerDemo)),
);
const PromptBoxDemo = dynamic(
  loader('prompt-box', () => import('@/parts/prompt-box/demo').then((mod) => mod.PromptBoxDemo)),
);
const ReceiptReadDemo = dynamic(
  loader('read-a-receipt', () => import('@/parts/receipt-read/demo').then((mod) => mod.ReceiptReadDemo)),
);
const ReviewCoverageDemo = dynamic(
  loader('review-coverage', () => import('@/parts/review-coverage/demo').then((mod) => mod.ReviewCoverageDemo)),
);
const ReviewFindingsDemo = dynamic(
  loader('review-findings', () => import('@/parts/review-findings/demo').then((mod) => mod.ReviewFindingsDemo)),
);
const RiskTiersDemo = dynamic(
  loader('risk-tiered-approval', () => import('@/parts/risk-tiers/demo').then((mod) => mod.RiskTiersDemo)),
);
const RunStepsDemo = dynamic(
  loader('failed-step', () => import('@/parts/run-steps/demo').then((mod) => mod.RunStepsDemo)),
);
const RunTimelineDemo = dynamic(
  loader('run-timeline', () => import('@/parts/run-timeline/demo').then((mod) => mod.RunTimelineDemo)),
);
const SafeStopDemo = dynamic(
  loader('stop-to-a-safe-state', () => import('@/parts/safe-stop/demo').then((mod) => mod.SafeStopDemo)),
);
const ShowTheMathDemo = dynamic(
  loader('show-the-math', () => import('@/parts/show-the-math/demo').then((mod) => mod.ShowTheMathDemo)),
);
const StepStatesDemo = dynamic(
  loader('step-states', () => import('@/parts/step-states/demo').then((mod) => mod.StepStatesDemo)),
);
const SourcedAnswerDemo = dynamic(
  loader('source-linked-claims', () => import('@/parts/sourced-answer/demo').then((mod) => mod.SourcedAnswerDemo)),
);
const StreamedAnswerDemo = dynamic(
  loader('streamed-answer', () => import('@/parts/streamed-answer/demo').then((mod) => mod.StreamedAnswerDemo)),
);
const SuggestionChipsDemo = dynamic(
  loader('suggestion-chips', () => import('@/parts/suggestion-chips/demo').then((mod) => mod.SuggestionChipsDemo)),
);
const ThinkingLineDemo = dynamic(
  loader('thinking-line', () => import('@/parts/thinking-line/demo').then((mod) => mod.ThinkingLineDemo)),
);
const ToolCallDemo = dynamic(
  loader('tool-call', () => import('@/parts/tool-call/demo').then((mod) => mod.ToolCallDemo)),
);
const ToolPermissionsDemo = dynamic(
  loader('tool-permissions', () => import('@/parts/tool-permissions/demo').then((mod) => mod.ToolPermissionsDemo)),
);
const UndoWindowDemo = dynamic(
  loader('undo-window', () => import('@/parts/undo-window/demo').then((mod) => mod.UndoWindowDemo)),
);
const WhatChangedDemo = dynamic(
  loader('what-changed', () => import('@/parts/what-changed/demo').then((mod) => mod.WhatChangedDemo)),
);
const CriticalAlertDemo = dynamic(
  loader('critical-alert', () => import('@/parts/critical-alert/demo').then((mod) => mod.CriticalAlertDemo)),
);
const TakeTheWheelDemo = dynamic(
  loader('take-the-wheel', () => import('@/parts/take-wheel/demo').then((mod) => mod.TakeTheWheelDemo)),
);
const TeachRuleDemo = dynamic(
  loader('teach-a-rule', () => import('@/parts/teach-rule/demo').then((mod) => mod.TeachRuleDemo)),
);
const SpendLimitDemo = dynamic(
  loader('spend-limit', () => import('@/parts/spend-limit/demo').then((mod) => mod.SpendLimitDemo)),
);
const MaskedDataDemo = dynamic(
  loader('masked-before-sending', () => import('@/parts/masked-data/demo').then((mod) => mod.MaskedDataDemo)),
);
const SampleFirstDemo = dynamic(
  loader('sample-before-scale', () => import('@/parts/sample-first/demo').then((mod) => mod.SampleFirstDemo)),
);
const NamedReviewerDemo = dynamic(
  loader('named-reviewer', () => import('@/parts/named-reviewer/demo').then((mod) => mod.NamedReviewerDemo)),
);
const ParallelAgentsDemo = dynamic(
  loader('agents-in-parallel', () => import('@/parts/parallel-agents/demo').then((mod) => mod.ParallelAgentsDemo)),
);
const DataTableDemo = dynamic(
  loader('data-table', () => import('@/parts/data-table/demo').then((mod) => mod.DataTableDemo)),
);
const WhileAwayDemo = dynamic(
  loader('while-you-were-away', () => import('@/parts/while-away/demo').then((mod) => mod.WhileAwayDemo)),
);
const TalkToTypeDemo = dynamic(
  loader('talk-to-type', () => import('@/parts/talk-to-type/demo').then((mod) => mod.TalkToTypeDemo)),
);
const HeardRightDemo = dynamic(
  loader('heard-it-right', () => import('@/parts/heard-right/demo').then((mod) => mod.HeardRightDemo)),
);
const VoiceNoteDemo = dynamic(
  loader('voice-note', () => import('@/parts/voice-note/demo').then((mod) => mod.VoiceNoteDemo)),
);
const VoiceSessionDemo = dynamic(
  loader('voice-session', () => import('@/parts/voice-session/demo').then((mod) => mod.VoiceSessionDemo)),
);
const ReadBackDemo = dynamic(
  loader('read-back-before-acting', () => import('@/parts/read-back/demo').then((mod) => mod.ReadBackDemo)),
);
const ListenInDemo = dynamic(
  loader('listen-in-and-take-over', () => import('@/parts/listen-in/demo').then((mod) => mod.ListenInDemo)),
);
const AfterCallDemo = dynamic(
  loader('after-the-call', () => import('@/parts/after-call/demo').then((mod) => mod.AfterCallDemo)),
);
const EditResendDemo = dynamic(
  loader('edit-and-resend', () => import('@/parts/edit-resend/demo').then((mod) => mod.EditResendDemo)),
);
const FailedAnswerDemo = dynamic(
  loader('failed-answer', () => import('@/parts/failed-answer/demo').then((mod) => mod.FailedAnswerDemo)),
);
const MentionMenuDemo = dynamic(
  loader('commands-and-mentions', () => import('@/parts/mention-menu/demo').then((mod) => mod.MentionMenuDemo)),
);
const ReplyLineDemo = dynamic(
  loader('reply-to-a-line', () => import('@/parts/reply-line/demo').then((mod) => mod.ReplyLineDemo)),
);
const MemoryNoticeDemo = dynamic(
  loader('memory-notice', () => import('@/parts/memory-notice/demo').then((mod) => mod.MemoryNoticeDemo)),
);
const SidePanelDemo = dynamic(
  loader('side-panel', () => import('@/parts/side-panel/demo').then((mod) => mod.SidePanelDemo)),
);
const DraftSendDemo = dynamic(
  loader('draft-to-send', () => import('@/parts/draft-send/demo').then((mod) => mod.DraftSendDemo)),
);
const SideOptionsDemo = dynamic(
  loader('options-side-by-side', () => import('@/parts/side-options/demo').then((mod) => mod.SideOptionsDemo)),
);
const ChatFormDemo = dynamic(
  loader('form-in-chat', () => import('@/parts/chat-form/demo').then((mod) => mod.ChatFormDemo)),
);
const PickTimeDemo = dynamic(
  loader('pick-a-time', () => import('@/parts/pick-time/demo').then((mod) => mod.PickTimeDemo)),
);
const OrderSummaryDemo = dynamic(
  loader('order-summary', () => import('@/parts/order-summary/demo').then((mod) => mod.OrderSummaryDemo)),
);
const RecordCardDemo = dynamic(
  loader('record-card', () => import('@/parts/record-card/demo').then((mod) => mod.RecordCardDemo)),
);
const GenImagesDemo = dynamic(
  loader('generated-images', () => import('@/parts/gen-images/demo').then((mod) => mod.GenImagesDemo)),
);
const FileMadeDemo = dynamic(
  loader('file-made', () => import('@/parts/file-made/demo').then((mod) => mod.FileMadeDemo)),
);
const CodeChangeDemo = dynamic(
  loader('code-change', () => import('@/parts/code-change/demo').then((mod) => mod.CodeChangeDemo)),
);
const InlineCheckDemo = dynamic(
  loader('inline-check', () => import('@/parts/inline-check/demo').then((mod) => mod.InlineCheckDemo)),
);
const LoaderDemo = dynamic(loader('loader', () => import('@/parts/loader/demo').then((mod) => mod.LoaderDemo)));
const WaitLimitDemo = dynamic(
  loader('wait-with-a-limit', () => import('@/parts/wait-limit/demo').then((mod) => mod.WaitLimitDemo)),
);
const FilesEditedDemo = dynamic(
  loader('files-edited', () => import('@/parts/files-edited/demo').then((mod) => mod.FilesEditedDemo)),
);
const MapPlacesDemo = dynamic(
  loader('map-and-places', () => import('@/parts/map-places/demo').then((mod) => mod.MapPlacesDemo)),
);
const ScheduledTaskDemo = dynamic(
  loader('scheduled-task', () => import('@/parts/scheduled-task/demo').then((mod) => mod.ScheduledTaskDemo)),
);

/** Loads a part's demo, and says when it is here. */
export async function loadPart(slug: string) {
  await LOADERS[slug]?.();
}

/** Starts loading a part's demo before its page opens, so following a link to it draws at once. */
export function preloadPart(slug: string) {
  // A load that fails here is tried again when the part is drawn.
  loadPart(slug).catch(() => {});
}

setPreloadPart(preloadPart);

export interface DemoProps {
  /** "play", or the id of one state to show. */
  view: string;
  /** True when the state came from ?state=: it is drawn with no motion, for a picture. A state picked on the stage stays alive. */
  frozen?: boolean;
  nonce: number;
  auto?: string;
  /** The id of the staging picked on the stage, for a part that has more than one. */
  variant?: string;
  /** On a gallery card that starts to play: the state it showed still. The film picks up from there, so nothing jumps. */
  from?: string;
}

/** What draws a part. Its words are in part-copy.ts. */
export interface Part {
  name: string;
  Demo: ComponentType<DemoProps>;
  states: { id: string; label: string }[];
  /** Values ?auto= takes: each presses one button by itself, for a recording. */
  autos: string[];
  /** Height of the stage in px when the part needs more room than the usual 580. */
  stage?: number;
  /** Sets a small part in the middle of the stage instead of at its top. */
  centered?: boolean;
  /** Ways to stage the part, switched on the stage. The last one is shown first. */
  variants?: { id: string; label: string }[];
  /** A flow built round the part: its page ends on that flow's card. */
  flow?: string;
  /** How the part sits on its card on the home page. */
  tile: Tile;
}

export interface Tile {
  /** The state the card rests in. */
  view: string;
  /** What plays by itself while the pointer is on the card. */
  auto?: string;
  variant?: string;
  /** Hangs the part from the top of the card and lets its foot fade out. Without it the part sits in the middle. */
  top?: boolean;
  /** With top: the part fits whole, so its foot gets no fade. */
  whole?: boolean;
  /** Draws the part smaller, for one that would lose its point if cut. */
  scale?: number;
  /** How wide the part draws, when less than the usual 440 px: the card places it by this before any script runs. */
  wide?: number;
}

export const PARTS: Record<string, Part> = {
  'critical-alert': {
    name: 'Critical alert',
    Demo: CriticalAlertDemo,
    states: [
      { id: 'raised', label: 'Raised' },
      { id: 'paged', label: 'Paged' },
      { id: 'taken', label: 'Yours' },
      { id: 'holding', label: 'Key held' },
      { id: 'theirs', label: 'Taken by Dana' },
      { id: 'cancelled', label: 'Cancelled' },
      { id: 'released', label: 'Released' },
    ],
    autos: ['cancel', 'release', 'page'],
    tile: { view: 'raised', auto: 'cancel', scale: 0.88, wide: 420 },
  },
  'read-a-receipt': {
    name: 'Read a receipt',
    Demo: ReceiptReadDemo,
    states: [
      { id: 'empty', label: 'Empty' },
      { id: 'over', label: 'Photo over it' },
      { id: 'edges', label: 'Edges found' },
      { id: 'reading', label: 'Reading' },
      { id: 'filled', label: 'Filled' },
      { id: 'source', label: 'Words lit' },
      { id: 'ready', label: 'Ready' },
      { id: 'added', label: 'Sent' },
    ],
    autos: ['read', 'check'],
    stage: 720,
    tile: { view: 'filled', auto: 'check', variant: 'tile', top: true },
  },
  'fill-from-a-file': {
    name: 'Fill from a file',
    Demo: FormFillDemo,
    states: [
      { id: 'empty', label: 'Empty' },
      { id: 'over', label: 'File over it' },
      { id: 'reading', label: 'Reading' },
      { id: 'filled', label: 'Filled' },
      { id: 'source', label: 'Words lit' },
      { id: 'ready', label: 'Ready' },
      { id: 'added', label: 'Sent' },
    ],
    autos: ['fill', 'check'],
    stage: 720,
    tile: { view: 'filled', auto: 'check', variant: 'tile', top: true },
  },
  'show-the-math': {
    name: 'Show the math',
    Demo: ShowTheMathDemo,
    states: [
      { id: 'math', label: 'Working' },
      { id: 'open', label: 'Line open' },
      { id: 'ruled', label: 'Ruled out' },
      { id: 'changed', label: 'Changed' },
    ],
    autos: ['count'],
    tile: { view: 'math', auto: 'count', top: true, whole: true, scale: 0.84 },
  },
  'review-coverage': {
    name: 'Review coverage',
    Demo: ReviewCoverageDemo,
    states: [
      { id: 'start', label: 'Start' },
      { id: 'flagged', label: 'Flagged open' },
      { id: 'sampled', label: 'Spot checked' },
      { id: 'paid', label: 'Paid' },
    ],
    autos: ['run'],
    tile: { view: 'start', auto: 'run', top: true, scale: 0.84 },
  },
  'evidence-beside-verdict': {
    name: 'Evidence beside verdict',
    Demo: EvidencePaneDemo,
    states: [
      { id: 'fail', label: 'Fail' },
      { id: 'looked', label: 'Not found' },
      { id: 'nowhere', label: 'Not in the document' },
      { id: 'changed', label: 'Changed' },
      { id: 'sent', label: 'Sent' },
    ],
    autos: ['walk'],
    stage: 680,
    tile: { view: 'fail', auto: 'walk', variant: 'tile', top: true },
  },
  'document-annotations': {
    name: 'Document annotations',
    Demo: DocNotesDemo,
    states: [
      { id: 'reading', label: 'Reading' },
      { id: 'notes', label: 'Notes' },
      { id: 'open', label: 'Note open' },
      { id: 'picked', label: 'Words picked' },
      { id: 'asking', label: 'Asking' },
      { id: 'answered', label: 'Answered' },
    ],
    autos: ['ask', 'note', 'read'],
    stage: 700,
    tile: { view: 'answered', auto: 'note', variant: 'tile', top: true },
  },
  'run-timeline': {
    name: 'Run timeline',
    Demo: RunTimelineDemo,
    states: [
      { id: 'running', label: 'Running' },
      { id: 'waiting', label: 'Waiting' },
      { id: 'done', label: 'Done' },
      { id: 'open', label: 'Row open' },
      { id: 'failed', label: 'Failed' },
      { id: 'stopped', label: 'Stopped' },
    ],
    autos: ['open'],
    centered: true,
    tile: { view: 'done', auto: 'open', top: true, whole: true, scale: 0.84 },
  },
  'chart-answer': {
    name: 'Chart answer',
    Demo: ChartAnswerDemo,
    states: [
      { id: 'chart', label: 'Chart' },
      { id: 'bar', label: 'Bar picked' },
      { id: 'table', label: 'Table' },
      { id: 'method', label: 'How it was counted' },
    ],
    autos: ['hover', 'table', 'method'],
    tile: { view: 'chart', auto: 'hover', variant: 'card', top: true, whole: true, scale: 0.84 },
  },
  'suggestion-chips': {
    name: 'Suggestion chips',
    Demo: SuggestionChipsDemo,
    states: [
      { id: 'start', label: 'Empty chat' },
      { id: 'picked', label: 'In the box' },
      { id: 'follow', label: 'After an answer' },
    ],
    autos: ['pick'],
    tile: { view: 'follow', auto: 'pick', top: true, scale: 0.84 },
  },
  'long-run-progress': {
    name: 'Long-run progress',
    Demo: LongRunDemo,
    states: [
      { id: 'running', label: 'Running' },
      { id: 'open', label: 'Phases open' },
      { id: 'slow', label: 'Slowed down' },
      { id: 'done', label: 'Done' },
    ],
    autos: ['open', 'notify'],
    centered: true,
    tile: { view: 'running', auto: 'open', scale: 0.88 },
  },
  'wait-with-a-limit': {
    name: 'Wait with a limit',
    Demo: WaitLimitDemo,
    states: [
      { id: 'waiting', label: 'Waiting' },
      { id: 'open', label: 'Checks open' },
      { id: 'left', label: 'Time is up' },
      { id: 'back', label: 'All back' },
      { id: 'done', label: 'Done' },
      { id: 'long', label: 'A long plan' },
    ],
    autos: ['open', 'skip'],
    tile: { view: 'waiting', auto: 'skip', scale: 0.88, wide: 420 },
  },
  'answer-actions': {
    name: 'Answer actions',
    Demo: AnswerActionsDemo,
    states: [
      { id: 'resting', label: 'At rest' },
      { id: 'liked', label: 'Thumbs up' },
      { id: 'asking', label: 'Asks why' },
      { id: 'retried', label: 'Second try' },
    ],
    autos: ['copy', 'down', 'retry'],
    tile: { view: 'asking', auto: 'down', top: true, scale: 0.88 },
  },
  'streamed-answer': {
    name: 'Streamed answer',
    Demo: StreamedAnswerDemo,
    states: [
      { id: 'streaming', label: 'Streaming' },
      { id: 'away', label: 'Scrolled up' },
      { id: 'done', label: 'Done' },
      { id: 'stopped', label: 'Stopped' },
      { id: 'failed', label: 'Connection lost' },
    ],
    autos: ['scroll', 'stop', 'drop'],
    tile: { view: 'streaming', auto: 'scroll', top: true, scale: 0.84 },
  },
  'tool-call': {
    name: 'Tool call',
    Demo: ToolCallDemo,
    states: [
      { id: 'running', label: 'Running' },
      { id: 'done', label: 'Done' },
      { id: 'open', label: 'Open' },
      { id: 'row', label: 'Row open' },
      { id: 'failed', label: 'Failed' },
    ],
    autos: ['open', 'retry'],
    tile: { view: 'open', auto: 'open', top: true, scale: 0.9 },
  },
  loader: {
    name: 'Loader',
    Demo: LoaderDemo,
    states: [
      { id: 'working', label: 'Connecting' },
      { id: 'done', label: 'Connected' },
      { id: 'failed', label: 'Failed' },
    ],
    autos: ['connect', 'retry'],
    centered: true,
    variants: [
      { id: 'two', label: 'Two lights' },
      { id: 'white', label: 'White' },
      { id: 'colour', label: 'Colour' },
      { id: 'all', label: 'All' },
    ],
    tile: { view: 'working', auto: 'connect', variant: 'colour', wide: 340 },
  },
  'inline-check': {
    name: 'Inline check',
    Demo: InlineCheckDemo,
    states: [
      { id: 'checking', label: 'Checking' },
      { id: 'one', label: 'One back' },
      { id: 'done', label: 'Checked' },
      { id: 'unsure', label: 'Can’t tell' },
      { id: 'copied', label: 'Copied' },
    ],
    autos: ['check', 'copy'],
    centered: true,
    tile: { view: 'done', auto: 'check', scale: 0.9 },
  },
  'checklist-review': {
    name: 'Checklist review',
    Demo: ChecklistReviewDemo,
    states: [
      { id: 'review', label: 'To review' },
      { id: 'open', label: 'Rule open' },
      { id: 'changed', label: 'Two changed' },
      { id: 'sent', label: 'Sent' },
    ],
    autos: ['run'],
    flow: 'plan-check-beside-the-drawing',
    stage: 700,
    tile: { view: 'review', auto: 'run', top: true, scale: 0.84 },
  },
  'what-changed': {
    name: 'What changed',
    Demo: WhatChangedDemo,
    states: [
      { id: 'applied', label: 'After the fixes' },
      { id: 'undone', label: 'One undone' },
      { id: 'proposed', label: 'Before the fixes' },
      { id: 'left-out', label: 'One left out' },
    ],
    autos: ['undo'],
    stage: 800,
    tile: { view: 'applied', auto: 'undo', top: true, scale: 0.84 },
  },
  'review-findings': {
    name: 'Review findings',
    Demo: ReviewFindingsDemo,
    states: [
      { id: 'choosing', label: 'Findings' },
      { id: 'picked', label: 'One left out' },
      { id: 'fixing', label: 'Fixing' },
      { id: 'stopped', label: 'Stopped' },
      { id: 'done', label: 'All fixed' },
    ],
    autos: ['fix', 'stop'],
    stage: 700,
    tile: { view: 'choosing', auto: 'fix', top: true, scale: 0.84 },
  },
  'stop-to-a-safe-state': {
    name: 'Stop to a safe state',
    Demo: SafeStopDemo,
    states: [
      { id: 'running', label: 'Running' },
      { id: 'stopping', label: 'Stopping' },
      { id: 'stopped', label: 'Stopped' },
      { id: 'undone', label: 'Undone' },
      { id: 'done', label: 'Done' },
    ],
    autos: ['stop', 'resume', 'undo'],
    tile: { view: 'stopped', auto: 'stop', scale: 0.88, wide: 420 },
  },
  'plan-that-ticks-off': {
    name: 'Plan that ticks off',
    Demo: PlanDemo,
    states: [
      { id: 'running', label: 'Running' },
      { id: 'asking', label: 'Asks you' },
      { id: 'second', label: 'Second question' },
      { id: 'resumed', label: 'Goes on' },
      { id: 'done', label: 'Done' },
    ],
    autos: ['answer'],
    stage: 640,
    tile: { view: 'asking', auto: 'answer', top: true, scale: 0.88 },
  },
  'low-confidence-highlight': {
    name: 'Low-confidence highlight',
    Demo: LowConfidenceDemo,
    states: [
      { id: 'checking', label: 'Two to check' },
      { id: 'one-left', label: 'One left' },
      { id: 'checked', label: 'All checked' },
      { id: 'saved', label: 'Saved' },
    ],
    autos: ['check'],
    tile: { view: 'checking', auto: 'check', top: true, scale: 0.88, wide: 420 },
  },
  'prompt-box': {
    name: 'Prompt box',
    Demo: PromptBoxDemo,
    states: [
      { id: 'empty', label: 'Empty' },
      { id: 'typing', label: 'Ready to send' },
      { id: 'running', label: 'Agent working' },
      { id: 'queued', label: 'One queued' },
    ],
    autos: ['send'],
    variants: [
      { id: 'replace', label: 'Replace' },
      { id: 'beside', label: 'Droplet' },
    ],
    tile: { view: 'typing', auto: 'send' },
  },
  'agent-picker': {
    name: 'Agent picker',
    Demo: AgentPickerDemo,
    states: [
      { id: 'closed', label: 'Closed' },
      { id: 'models', label: 'Models open' },
      { id: 'effort', label: 'Effort open' },
      { id: 'subagents', label: 'Sub-agents open' },
      { id: 'picked', label: 'Sub-agents picked' },
      { id: 'working', label: 'Team working' },
    ],
    autos: ['pick'],
    tile: { view: 'models', auto: 'pick', scale: 0.84 },
  },
  'dry-run-preview': {
    name: 'Dry-run preview',
    Demo: DryRunDemo,
    states: [
      { id: 'rehearsing', label: 'Rehearsing' },
      { id: 'ready', label: 'Ready' },
      { id: 'running', label: 'Running' },
      { id: 'done', label: 'Done' },
      { id: 'cancelled', label: 'Cancelled' },
    ],
    autos: ['run', 'cancel'],
    tile: { view: 'ready', auto: 'run', top: true, scale: 0.88, wide: 420 },
  },
  'approval-inbox': {
    name: 'Approval inbox',
    Demo: ApprovalInboxDemo,
    states: [
      { id: 'stack', label: 'Stack' },
      { id: 'list', label: 'List' },
      { id: 'decided', label: 'One decided' },
      { id: 'empty', label: 'All clear' },
    ],
    autos: ['approve', 'clear'],
    tile: { view: 'stack', auto: 'clear', scale: 0.88, wide: 420 },
  },
  'thinking-line': {
    name: 'Thinking line',
    Demo: ThinkingLineDemo,
    states: [
      { id: 'thinking', label: 'Thinking' },
      { id: 'open', label: 'Trail open' },
      { id: 'done', label: 'Done' },
      { id: 'trail', label: 'Done, trail open' },
      { id: 'stopped', label: 'Stopped' },
    ],
    autos: ['open', 'stop'],
    tile: { view: 'open', auto: 'open' },
  },
  'decide-first': {
    name: 'Decide first, then reveal',
    Demo: DecideFirstDemo,
    states: [
      { id: 'deciding', label: 'Deciding' },
      { id: 'agree', label: 'You agree' },
      { id: 'differ', label: 'You differ' },
      { id: 'settled', label: 'Settled' },
    ],
    autos: ['agree', 'differ'],
    tile: { view: 'deciding', auto: 'differ', scale: 0.88, wide: 420 },
  },
  'autonomy-dial': {
    name: 'Autonomy dial',
    Demo: AutonomyDialDemo,
    states: [
      { id: 'suggest', label: 'Suggest' },
      { id: 'ask-first', label: 'Ask first' },
      { id: 'act-and-tell', label: 'Act and tell' },
      { id: 'on-its-own', label: 'On its own' },
      { id: 'by-hand', label: 'Set by hand' },
    ],
    autos: ['raise', 'lower'],
    tile: { view: 'act-and-tell', auto: 'raise', top: true, scale: 0.88, wide: 420 },
  },
  'autonomy-rail': {
    name: 'Autonomy rail',
    Demo: AutonomyRailDemo,
    states: [
      { id: 'suggest', label: 'Suggest' },
      { id: 'ask-first', label: 'Ask first' },
      { id: 'act-and-tell', label: 'Act and tell' },
      { id: 'on-its-own', label: 'On its own' },
      { id: 'by-hand', label: 'Set by hand' },
    ],
    autos: ['raise', 'lower'],
    tile: { view: 'act-and-tell', auto: 'raise', top: true, scale: 0.88, wide: 420 },
  },
  'source-linked-claims': {
    name: 'Source-linked claims',
    Demo: SourcedAnswerDemo,
    states: [
      { id: 'thinking', label: 'Thinking' },
      { id: 'answer', label: 'Answer' },
      { id: 'source', label: 'Source open' },
      { id: 'no-source', label: 'No source' },
    ],
    autos: ['open'],
    tile: { view: 'source', auto: 'open' },
  },
  'risk-tiered-approval': {
    name: 'Risk-tiered approval',
    Demo: RiskTiersDemo,
    states: [
      { id: 'running', label: 'Running' },
      { id: 'waiting', label: 'Waits for you' },
      { id: 'approved', label: 'Approved' },
      { id: 'declined', label: 'Declined' },
    ],
    autos: ['approve', 'decline'],
    tile: { view: 'waiting', auto: 'approve', top: true, whole: true, scale: 0.88, wide: 420 },
  },
  'undo-window': {
    name: 'Undo window',
    Demo: UndoWindowDemo,
    states: [
      { id: 'counting', label: 'Counting' },
      { id: 'undone', label: 'Undone' },
      { id: 'kept', label: 'Kept' },
    ],
    autos: ['undo'],
    centered: true,
    variants: [
      { id: 'alone', label: 'Alone' },
      { id: 'stack', label: 'Stack' },
    ],
    tile: { view: 'counting', auto: 'undo', variant: 'stack' },
  },
  'clarifying-question': {
    name: 'Clarifying question',
    Demo: ClarifyingQuestionDemo,
    states: [
      { id: 'thinking', label: 'Thinking' },
      { id: 'asking', label: 'Asking' },
      { id: 'searching', label: 'Searching' },
      { id: 'no-match', label: 'No match' },
      { id: 'picked', label: 'Picked' },
    ],
    autos: ['pick', 'search'],
    stage: 700,
    variants: [
      { id: 'clips', label: 'Previews' },
      { id: 'box', label: 'Prompt box' },
      { id: 'chat', label: 'In the chat' },
    ],
    tile: { view: 'asking', auto: 'pick', scale: 0.88, wide: 420 },
  },
  'failed-step': {
    name: 'Failed step',
    Demo: RunStepsDemo,
    states: [
      { id: 'running', label: 'Running' },
      { id: 'needs-you', label: 'Needs you' },
      { id: 'done', label: 'Done' },
      { id: 'skipped', label: 'Skipped' },
      { id: 'failed', label: 'Failed' },
      { id: 'stopped', label: 'Stopped' },
    ],
    autos: ['retry', 'skip'],
    tile: { view: 'needs-you', auto: 'retry', top: true, scale: 0.88, wide: 420 },
  },
  'step-states': {
    name: 'Step states',
    Demo: StepStatesDemo,
    states: [
      { id: 'mixed', label: 'Mixed' },
      { id: 'approved', label: 'Approved' },
      { id: 'declined', label: 'Declined' },
      { id: 'failed', label: 'Failed' },
      { id: 'done', label: 'Done' },
    ],
    autos: ['approve', 'decline'],
    tile: { view: 'mixed', auto: 'approve', top: true, scale: 0.88, wide: 420 },
  },
  'agent-handoff': {
    name: 'Agent handoff',
    Demo: AgentHandoffDemo,
    states: [
      { id: 'waiting', label: 'Waiting' },
      { id: 'picked', label: 'Picked up' },
      { id: 'back', label: 'Back with agent' },
      { id: 'done', label: 'Done' },
      { id: 'failed', label: 'Failed' },
    ],
    autos: ['pickup', 'approve', 'decline', 'failed'],
    tile: { view: 'picked', auto: 'approve', top: true, whole: true, scale: 0.88, wide: 420 },
  },
  'hand-over': {
    name: 'Hand over to a person',
    Demo: HandOverDemo,
    stage: 680,
    states: [
      { id: 'offered', label: 'Offered' },
      { id: 'brief', label: 'Brief' },
      { id: 'unsent', label: 'Not sent' },
      { id: 'waiting', label: 'Waiting' },
      { id: 'joined', label: 'Joined' },
      { id: 'back', label: 'Back with agent' },
      { id: 'offline', label: 'Nobody online' },
    ],
    autos: ['handoff', 'back'],
    tile: { view: 'brief', auto: 'handoff', top: true, scale: 0.8, wide: 420 },
  },
  'tool-permissions': {
    name: 'Tool permissions',
    Demo: ToolPermissionsDemo,
    stage: 720,
    states: [
      { id: 'resting', label: 'Resting' },
      { id: 'asking', label: 'Asking' },
      { id: 'allowed', label: 'Always allowed' },
    ],
    autos: ['always', 'once', 'deny'],
    tile: { view: 'asking', auto: 'always', variant: 'tile', scale: 0.88, wide: 420 },
  },
  'confidence-threshold': {
    name: 'Confidence threshold',
    Demo: ConfidenceFaderDemo,
    states: [
      { id: 'default', label: '85%' },
      { id: 'strict', label: 'Strict' },
      { id: 'loose', label: 'Loose' },
    ],
    autos: ['sweep'],
    tile: { view: 'default', auto: 'sweep', top: true, scale: 0.88, wide: 420 },
  },
  'connect-a-source': {
    name: 'Connect a source',
    Demo: ConnectSourcesDemo,
    stage: 640,
    states: [
      { id: 'empty', label: 'Empty' },
      { id: 'connecting', label: 'Connecting' },
      { id: 'connected', label: 'Connected' },
      { id: 'asking', label: 'Asking an admin' },
      { id: 'asked-admin', label: 'Asked admin' },
      { id: 'failed', label: 'Failed' },
    ],
    autos: ['connect', 'ask', 'retry'],
    tile: { view: 'empty', auto: 'connect', top: true, whole: true, scale: 0.88, wide: 420 },
  },
  'found-for-you': {
    name: 'Found for you',
    Demo: FoundForYouDemo,
    stage: 640,
    states: [
      { id: 'found', label: 'Found' },
      { id: 'asking', label: 'Keep in sync?' },
      { id: 'synced', label: 'Synced' },
      { id: 'conflict', label: 'Conflict' },
      { id: 'none', label: 'Nothing found' },
      { id: 'searching', label: 'Pointing to it' },
    ],
    autos: ['use', 'pick'],
    tile: { view: 'found', auto: 'use', top: true, scale: 0.88, wide: 420 },
  },
  'while-you-were-away': {
    name: 'While you were away',
    Demo: WhileAwayDemo,
    stage: 680,
    states: [
      { id: 'summary', label: 'Summary' },
      { id: 'open', label: 'Open' },
      { id: 'undone', label: 'Undone' },
      { id: 'waiting', label: 'Waits for you' },
      { id: 'caught-up', label: 'Caught up' },
      { id: 'quiet', label: 'Quiet' },
    ],
    autos: ['open', 'undo'],
    tile: { view: 'summary', auto: 'undo', top: true, scale: 0.88, wide: 420 },
  },
  'data-table': {
    name: 'Data table',
    Demo: DataTableDemo,
    states: [
      { id: 'runs', label: 'Runs' },
      { id: 'picked', label: 'Rows picked' },
      { id: 'asking', label: 'Asks first' },
      { id: 'sorted', label: 'Sorted' },
      { id: 'approvals', label: 'Approvals' },
      { id: 'agents', label: 'Reorder' },
      { id: 'open', label: 'Row open' },
      { id: 'loading', label: 'Loading' },
      { id: 'empty', label: 'Empty' },
    ],
    autos: ['select', 'sort', 'approve', 'reorder'],
    stage: 660,
    tile: { view: 'runs', auto: 'select', variant: 'tile', top: true },
  },
  'agents-in-parallel': {
    name: 'Agents in parallel',
    Demo: ParallelAgentsDemo,
    states: [
      { id: 'running', label: 'All running' },
      { id: 'stuck', label: 'One has a question' },
      { id: 'held', label: 'The rest are back' },
      { id: 'failed', label: 'One failed' },
      { id: 'merging', label: 'Merging' },
      { id: 'done', label: 'Done' },
      { id: 'summary', label: 'Summary open' },
      { id: 'skipped', label: 'One skipped' },
      { id: 'leftout', label: 'One left out' },
    ],
    autos: ['answer'],
    tile: { view: 'stuck', auto: 'answer', top: true, scale: 0.88, wide: 420 },
  },
  'named-reviewer': {
    name: 'Named reviewer',
    Demo: NamedReviewerDemo,
    states: [
      { id: 'yours', label: 'Yours to sign' },
      { id: 'passing', label: 'Passing it on' },
      { id: 'passed', label: 'Passed on' },
      { id: 'signed', label: 'Signed' },
    ],
    autos: ['sign', 'pass'],
    tile: { view: 'yours', auto: 'sign' },
  },
  'sample-before-scale': {
    name: 'Sample before scale',
    Demo: SampleFirstDemo,
    states: [
      { id: 'sampling', label: 'Sampling' },
      { id: 'review', label: 'Waits for you' },
      { id: 'flagged', label: 'One marked wrong' },
      { id: 'running', label: 'Running the rest' },
      { id: 'done', label: 'Done' },
      { id: 'stopped', label: 'Stopped' },
    ],
    autos: ['run', 'flag'],
    tile: { view: 'review', auto: 'run', top: true },
  },
  'masked-before-sending': {
    name: 'Masked before sending',
    Demo: MaskedDataDemo,
    centered: true,
    states: [
      { id: 'scanning', label: 'Looking' },
      { id: 'hidden', label: 'Covered' },
      { id: 'open', label: 'One let through' },
      { id: 'sent', label: 'Sent' },
    ],
    autos: ['peek', 'send'],
    tile: { view: 'hidden', auto: 'peek' },
  },
  'spend-limit': {
    name: 'Spend limit',
    Demo: SpendLimitDemo,
    centered: true,
    states: [
      { id: 'running', label: 'Running' },
      { id: 'asking', label: 'Asks first' },
      { id: 'raising', label: 'Higher limit picked' },
      { id: 'stopped', label: 'Stopped' },
      { id: 'done', label: 'Done' },
    ],
    autos: ['allow', 'raise', 'stop'],
    tile: { view: 'asking', auto: 'raise' },
  },
  'teach-a-rule': {
    name: 'Teach it a rule',
    Demo: TeachRuleDemo,
    centered: true,
    states: [
      { id: 'asking', label: 'Asking' },
      { id: 'wider', label: 'For everyone' },
      { id: 'saved', label: 'Saved' },
      { id: 'dismissed', label: 'Not now' },
    ],
    autos: ['save', 'skip'],
    tile: { view: 'asking', auto: 'save' },
  },
  'take-the-wheel': {
    name: 'Take the wheel',
    Demo: TakeTheWheelDemo,
    states: [
      { id: 'driving', label: 'Agent driving' },
      { id: 'asking', label: 'Needs you' },
      { id: 'yours', label: 'You drive' },
      { id: 'back', label: 'Handed back' },
      { id: 'done', label: 'Done' },
    ],
    autos: ['take'],
    tile: { view: 'asking', auto: 'take', top: true },
  },
  'talk-to-type': {
    name: 'Talk to type',
    Demo: TalkToTypeDemo,
    states: [
      { id: 'idle', label: 'Waiting' },
      { id: 'listening', label: 'Held down' },
      { id: 'locked', label: 'Hands-free' },
      { id: 'heard', label: 'Ready to fix' },
      { id: 'sent', label: 'Sent' },
    ],
    autos: ['talk', 'lock', 'edge', 'slide'],
    variants: [
      { id: 'glow', label: 'Glow' },
      { id: 'wave', label: 'Wave' },
      { id: 'bars', label: 'Bars' },
    ],
    tile: { view: 'listening', auto: 'talk' },
  },
  'heard-it-right': {
    name: 'Heard it right?',
    Demo: HeardRightDemo,
    states: [
      { id: 'hearing', label: 'Hearing' },
      { id: 'unsure', label: 'Two words to check' },
      { id: 'open', label: 'Card open' },
      { id: 'settled', label: 'All checked' },
      { id: 'done', label: 'Booked' },
    ],
    autos: ['fix', 'early'],
    variants: [
      { id: 'inside', label: 'Bars inside' },
      { id: 'under', label: 'Bars under' },
    ],
    tile: { view: 'unsure', auto: 'fix' },
  },
  'voice-session': {
    name: 'Voice session',
    Demo: VoiceSessionDemo,
    centered: true,
    states: [
      { id: 'listening', label: 'Listening' },
      { id: 'thinking', label: 'Thinking' },
      { id: 'speaking', label: 'Speaking' },
      { id: 'interrupted', label: 'Cut in' },
      { id: 'muted', label: 'Muted' },
      { id: 'ended', label: 'Ended' },
    ],
    autos: ['talk', 'interrupt', 'mute'],
    tile: { view: 'speaking', auto: 'interrupt', scale: 0.8, wide: 420 },
  },
  'voice-note': {
    name: 'Voice note',
    Demo: VoiceNoteDemo,
    centered: true,
    states: [
      { id: 'paused', label: 'Ready' },
      { id: 'playing', label: 'Playing' },
      { id: 'scrubbing', label: 'Scrubbing' },
      { id: 'fast', label: 'At 1.5×' },
      { id: 'ended', label: 'Played' },
      { id: 'closed', label: 'Closed' },
    ],
    autos: ['play', 'close'],
    variants: [
      { id: 'orb', label: 'Orb' },
      { id: 'wave', label: 'Wave' },
      { id: 'pill', label: 'Player' },
      { id: 'chat', label: 'In the chat' },
    ],
    tile: { view: 'playing', auto: 'play' },
  },
  'read-back-before-acting': {
    name: 'Read back before acting',
    Demo: ReadBackDemo,
    centered: true,
    states: [
      { id: 'reading', label: 'Reading it back' },
      { id: 'listening', label: 'Listening' },
      { id: 'heard-yes', label: 'Heard yes' },
      { id: 'held', label: 'Heard no' },
      { id: 'sending', label: 'Sending' },
      { id: 'sent', label: 'Sent' },
      { id: 'failed', label: 'Failed' },
      { id: 'cancelled', label: 'Not sent' },
    ],
    autos: ['confirm', 'cancel', 'no'],
    tile: { view: 'heard-yes', auto: 'confirm' },
  },
  'listen-in-and-take-over': {
    name: 'Listen in and take over',
    Demo: ListenInDemo,
    centered: true,
    states: [
      { id: 'listening', label: 'Listening' },
      { id: 'flagged', label: 'Needs you' },
      { id: 'yours', label: 'You’re on' },
      { id: 'back', label: 'Handed back' },
      { id: 'ended', label: 'Ended' },
    ],
    autos: ['take', 'quiet'],
    tile: { view: 'flagged', auto: 'take', scale: 0.85, wide: 460 },
  },
  'after-the-call': {
    name: 'After the call',
    Demo: AfterCallDemo,
    stage: 760,
    states: [
      { id: 'ready', label: 'Ready' },
      { id: 'playing', label: 'Playing' },
      { id: 'decided', label: 'Decided' },
      { id: 'undone', label: 'Undone' },
    ],
    autos: ['decide', 'play', 'undo'],
    tile: { view: 'ready', auto: 'decide', top: true },
  },
  'edit-and-resend': {
    name: 'Edit and resend',
    Demo: EditResendDemo,
    states: [
      { id: 'thread', label: 'One version' },
      { id: 'editing', label: 'Editing' },
      { id: 'answering', label: 'New answer' },
      { id: 'versions', label: '3 of 3' },
      { id: 'older', label: '1 of 3' },
    ],
    autos: ['edit', 'switch'],
    tile: { view: 'versions', auto: 'switch' },
  },
  'failed-answer': {
    name: 'Failed answer',
    Demo: FailedAnswerDemo,
    states: [
      { id: 'lost', label: 'Connection lost' },
      { id: 'offline', label: 'Offline' },
      { id: 'reconnecting', label: 'Reconnecting' },
      { id: 'limit', label: 'Limit reached' },
      { id: 'stopped', label: 'Stopped' },
      { id: 'recovered', label: 'Recovered' },
    ],
    autos: ['retry', 'stop'],
    tile: { view: 'lost', auto: 'retry', top: true, scale: 0.84 },
  },
  'commands-and-mentions': {
    name: 'Commands and mentions',
    Demo: MentionMenuDemo,
    states: [
      { id: 'empty', label: 'Empty' },
      { id: 'slash', label: 'Tools' },
      { id: 'filtered', label: 'Filtered' },
      { id: 'mention', label: 'People and files' },
      { id: 'picked', label: 'Picked' },
      { id: 'no-match', label: 'No match' },
    ],
    autos: ['slash', 'mention'],
    tile: { view: 'slash', auto: 'slash', scale: 0.84 },
  },
  'reply-to-a-line': {
    name: 'Reply to a line',
    Demo: ReplyLineDemo,
    states: [
      { id: 'answer', label: 'Answer' },
      { id: 'selected', label: 'Selected' },
      { id: 'quoted', label: 'Quoted' },
      { id: 'sent', label: 'Sent' },
      { id: 'jump', label: 'Back to the line' },
    ],
    autos: ['reply', 'jump'],
    stage: 680,
    tile: { view: 'quoted', auto: 'reply', variant: 'tile', scale: 0.88 },
  },
  'memory-notice': {
    name: 'Memory notice',
    Demo: MemoryNoticeDemo,
    states: [
      { id: 'saved', label: 'Saved' },
      { id: 'open', label: 'Card open' },
      { id: 'editing', label: 'Editing' },
      { id: 'edited', label: 'Edited' },
      { id: 'forgotten', label: 'Forgotten' },
      { id: 'restored', label: 'Restored' },
    ],
    autos: ['save', 'edit', 'forget'],
    tile: { view: 'open', auto: 'forget', top: true },
  },
  'side-panel': {
    name: 'Side panel',
    Demo: SidePanelDemo,
    stage: 720,
    states: [
      { id: 'closed', label: 'In the chat' },
      { id: 'open', label: '2 of 2' },
      { id: 'writing', label: 'Rewriting' },
      { id: 'older', label: '1 of 3' },
      { id: 'copied', label: 'Copied' },
    ],
    autos: ['open', 'revise'],
    tile: { view: 'open', auto: 'revise', variant: 'tile', top: true, whole: true },
  },
  'draft-to-send': {
    name: 'Draft to send',
    Demo: DraftSendDemo,
    states: [
      { id: 'draft', label: 'Draft' },
      { id: 'editing', label: 'Editing' },
      { id: 'rewriting', label: 'Rewriting' },
      { id: 'sent', label: 'Undo open' },
      { id: 'done', label: 'Sent' },
    ],
    autos: ['send', 'tweak'],
    stage: 760,
    tile: { view: 'draft', auto: 'send', variant: 'tile', scale: 0.8 },
  },
  'options-side-by-side': {
    name: 'Options side by side',
    Demo: SideOptionsDemo,
    states: [
      { id: 'compare', label: 'Compare' },
      { id: 'focused', label: 'Reading a column' },
      { id: 'picked', label: 'Picked' },
    ],
    autos: ['pick'],
    stage: 720,
    tile: { view: 'compare', auto: 'pick', variant: 'card', top: true, whole: true, scale: 0.69, wide: 600 },
  },
  'form-in-chat': {
    name: 'Small form in chat',
    Demo: ChatFormDemo,
    states: [
      { id: 'asking', label: 'Asking' },
      { id: 'filled', label: 'Filled in' },
      { id: 'missing', label: 'Sent too early' },
      { id: 'sent', label: 'Sent' },
    ],
    autos: ['fill', 'missing'],
    stage: 700,
    tile: { view: 'asking', auto: 'fill', variant: 'card', top: true, scale: 0.84, wide: 440 },
  },
  'pick-a-time': {
    name: 'Pick a time',
    Demo: PickTimeDemo,
    states: [
      { id: 'slots', label: 'Times' },
      { id: 'picked', label: 'Picked' },
      { id: 'booked', label: 'Booked' },
      { id: 'taken', label: 'Just taken' },
    ],
    autos: ['book', 'taken'],
    tile: { view: 'picked', auto: 'book', variant: 'card', top: true, whole: true, scale: 0.86, wide: 440 },
  },
  'order-summary': {
    name: 'Order summary',
    Demo: OrderSummaryDemo,
    states: [
      { id: 'review', label: 'To check' },
      { id: 'changed', label: 'Changed' },
      { id: 'paying', label: 'Paying' },
      { id: 'paid', label: 'Paid' },
      { id: 'opened', label: 'Paid, open' },
      { id: 'declined', label: 'Declined' },
    ],
    autos: ['pay', 'edit'],
    stage: 820,
    tile: { view: 'review', auto: 'pay', variant: 'card', scale: 0.65, wide: 440 },
  },
  'record-card': {
    name: 'Record card',
    Demo: RecordCardDemo,
    states: [
      { id: 'card', label: 'Record' },
      { id: 'logging', label: 'Logging a call' },
      { id: 'logged', label: 'Logged' },
      { id: 'stale', label: 'Stale' },
    ],
    autos: ['log', 'refresh'],
    tile: { view: 'stale', auto: 'refresh', variant: 'card', top: true, scale: 0.86, wide: 440 },
  },
  'generated-images': {
    name: 'Generated images',
    Demo: GenImagesDemo,
    states: [
      { id: 'making', label: 'Making' },
      { id: 'grid', label: 'Four made' },
      { id: 'picked', label: 'Picked' },
      { id: 'varying', label: 'Varying' },
      { id: 'compare', label: 'Compare' },
      { id: 'used', label: 'Used' },
    ],
    autos: ['make', 'vary', 'compare'],
    stage: 880,
    variants: [
      { id: 'steps', label: 'Sharpen' },
      { id: 'top', label: 'Scan' },
      { id: 'glow', label: 'Glow' },
      { id: 'dots', label: 'Halftone' },
    ],
    tile: { view: 'grid', auto: 'compare', variant: 'card', top: true, scale: 0.7, wide: 440 },
  },
  'file-made': {
    name: 'File made',
    Demo: FileMadeDemo,
    states: [
      { id: 'making', label: 'Making' },
      { id: 'ready', label: 'Ready' },
      { id: 'preview', label: 'Preview' },
      { id: 'downloaded', label: 'Downloaded' },
      { id: 'failed', label: 'Failed' },
    ],
    autos: ['make', 'preview'],
    stage: 680,
    tile: { view: 'ready', auto: 'preview', variant: 'card', top: true, whole: true, scale: 0.68, wide: 440 },
  },
  'code-change': {
    name: 'Code change',
    Demo: CodeChangeDemo,
    states: [
      { id: 'proposed', label: 'Proposed' },
      { id: 'expanded', label: 'Expanded' },
      { id: 'applied', label: 'Applied' },
      { id: 'conflict', label: 'Conflict' },
    ],
    autos: ['apply', 'review'],
    stage: 720,
    tile: { view: 'proposed', auto: 'review', variant: 'card', top: true, scale: 0.84, wide: 440 },
  },
  'files-edited': {
    name: 'Files edited',
    Demo: FilesEditedDemo,
    states: [
      { id: 'writing', label: 'Writing' },
      { id: 'done', label: 'Edited' },
      { id: 'open', label: 'One open' },
      { id: 'one-back', label: 'One undone' },
      { id: 'undoing', label: 'Undoing' },
      { id: 'undone', label: 'All undone' },
      { id: 'redoing', label: 'Redoing' },
    ],
    autos: ['write', 'open', 'undo'],
    stage: 720,
    tile: { view: 'done', auto: 'undo', variant: 'card', top: true, scale: 0.84, wide: 440 },
  },
  'map-and-places': {
    name: 'Map and places',
    Demo: MapPlacesDemo,
    states: [
      { id: 'list', label: 'Places' },
      { id: 'hover', label: 'Pointed at' },
      { id: 'picked', label: 'Picked' },
      { id: 'closing', label: 'Closes soon' },
      { id: 'booking', label: 'Booking' },
      { id: 'booked', label: 'Booked' },
    ],
    autos: ['find', 'pick'],
    stage: 740,
    tile: { view: 'list', auto: 'pick', variant: 'card', top: true, scale: 0.82, wide: 440 },
  },
  'scheduled-task': {
    name: 'Scheduled task',
    Demo: ScheduledTaskDemo,
    states: [
      { id: 'confirm', label: 'To confirm' },
      { id: 'scheduled', label: 'Scheduled' },
      { id: 'details', label: 'Details open' },
      { id: 'ran', label: 'Ran' },
      { id: 'paused', label: 'Paused' },
      { id: 'failed', label: 'Run failed' },
    ],
    autos: ['schedule', 'pause', 'run'],
    tile: { view: 'confirm', auto: 'schedule', variant: 'card', top: true, scale: 0.86, wide: 440 },
  },
};
