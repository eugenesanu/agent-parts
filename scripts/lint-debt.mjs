// The shipped files that still break a rule a new Next.js project has on: react-hooks/refs, set-state-in-effect,
// immutability or purity. ESLint leaves those four rules off here (eslint.config.mjs), and the install line writes
// /* eslint-disable */ into the copy people get (registry.mjs), so a fresh project's lint stays green.
//
// This list only gets shorter. A part that is not on it has to pass the rules. Once you have fixed a file, take it off
// and run npm run lint.
export const LINT_DEBT = [
  'src/parts/after-call/after-call.tsx',
  'src/parts/agent-picker/agent-picker.tsx',
  'src/parts/answer-actions/answer-actions.tsx',
  'src/parts/approval-inbox/approval-inbox.tsx',
  'src/parts/checklist-review/checklist-review.tsx',
  'src/parts/clarifying-question/clarifying-question.tsx',
  'src/parts/connect-sources/connect-sources.tsx',
  'src/parts/critical-alert/critical-alert.tsx',
  'src/parts/data-table/data-table.tsx',
  'src/parts/doc-notes/doc-notes.tsx',
  'src/parts/dry-run/dry-run.tsx',
  'src/parts/evidence-pane/evidence-pane.tsx',
  'src/parts/failed-answer/failed-answer.tsx',
  'src/parts/form-fill/form-fill.tsx',
  'src/parts/found-for-you/found-for-you.tsx',
  'src/parts/hand-over/hand-over.tsx',
  'src/parts/kit/ui.tsx',
  'src/parts/long-run/long-run.tsx',
  'src/parts/mention-menu/mention-menu.tsx',
  'src/parts/parallel-agents/parallel-agents.tsx',
  'src/parts/pick-time/pick-time.tsx',
  'src/parts/plan/plan.tsx',
  'src/parts/read-back/read-back.tsx',
  'src/parts/review-coverage/review-coverage.tsx',
  'src/parts/review-findings/review-findings.tsx',
  'src/parts/run-steps/run-steps.tsx',
  'src/parts/safe-stop/safe-stop.tsx',
  'src/parts/sourced-answer/sourced-answer.tsx',
  'src/parts/thinking-line/thinking-line.tsx',
  'src/parts/what-changed/what-changed.tsx',
  'src/parts/while-away/while-away.tsx',
];
