import test from 'node:test';
import assert from 'node:assert/strict';
import { createExcalidrawElement } from './excalidrawEngine';
import {
  WORKSHOP_PLAYBOOK_PHASES,
  exportVotingResultsToCsv,
  exportWorkshopFacilitationMarkdown,
} from './workshopFacilitationEngine';

test('WORKSHOP_PLAYBOOK_PHASES provides the complete 4-stage facilitation sequence', () => {
  assert.equal(WORKSHOP_PLAYBOOK_PHASES.length, 4);
  assert.equal(WORKSHOP_PLAYBOOK_PHASES[0].id, 'silent-ideate');
  assert.equal(WORKSHOP_PLAYBOOK_PHASES[0].privateBrainstorm, true);
  assert.equal(WORKSHOP_PLAYBOOK_PHASES[1].privateBrainstorm, false);
  assert.equal(WORKSHOP_PLAYBOOK_PHASES[2].votingActive, true);
  assert.equal(WORKSHOP_PLAYBOOK_PHASES[2].blindVoting, true);
  assert.equal(WORKSHOP_PLAYBOOK_PHASES[3].id, 'decide-actions');
});

test('exportVotingResultsToCsv and exportWorkshopFacilitationMarkdown produce structured reports', () => {
  const s1 = createExcalidrawElement({
    id: 'st_1',
    type: 'sticky',
    x: 100,
    y: 100,
    width: 180,
    height: 150,
    text: 'Ship instant OpenAPI diagram import',
    authorName: 'Maya',
    votes: 6,
  });
  const s2 = createExcalidrawElement({
    id: 'st_2',
    type: 'sticky',
    x: 320,
    y: 100,
    width: 180,
    height: 150,
    text: 'Add blind voting, CSV export',
    authorName: 'Liam',
    votes: 4,
  });
  const poll = createExcalidrawElement({
    id: 'poll_1',
    type: 'rectangle',
    shapeVariant: 'live-poll',
    x: 100,
    y: 300,
    width: 280,
    height: 180,
    pollData: {
      question: 'Primary Q3 focus?',
      options: [
        { id: 'o1', label: 'Interoperability', votes: 7 },
        { id: 'o2', label: 'Facilitation', votes: 3 },
      ],
    },
  });
  const tracker = createExcalidrawElement({
    id: 'tr_1',
    type: 'rectangle',
    shapeVariant: 'project-tracker',
    x: 420,
    y: 300,
    width: 340,
    height: 180,
    trackerData: {
      title: 'Sprint Actions',
      items: [
        { id: 'i1', task: 'Build Draw.io XML exporter', owner: 'Maya', status: 'Done', due: 'Fri' },
        { id: 'i2', task: 'QA Workshop reports', owner: 'Liam', status: 'In Progress', due: 'Mon' },
      ],
    },
  });

  const csv = exportVotingResultsToCsv([s1, s2], 'Q3 Priorities');
  const csvLines = csv.split('\n');
  assert.equal(csvLines.length, 3);
  assert.match(csvLines[0], /^Rank,Prompt,Card Text,Author,Votes,Vote Share %/);
  assert.match(csvLines[1], /^1,Q3 Priorities,Ship instant OpenAPI diagram import,Maya,6,60%/);
  // Comma inside card text must be properly CSV-quoted
  assert.match(csvLines[2], /"Add blind voting, CSV export"/);

  const md = exportWorkshopFacilitationMarkdown([s1, s2, poll, tracker], {
    boardTitle: 'Q3 Roadmap Workshop',
    votingPrompt: 'Q3 Priorities',
  });
  assert.match(md, /# Q3 Roadmap Workshop — Workshop Facilitation Report/);
  assert.match(md, /## Top Voted Priorities \(Q3 Priorities\)/);
  assert.match(md, /\| #1 \| Ship instant OpenAPI diagram import \| \*\*6\*\* \| 60% \|/);
  assert.match(md, /## Live Poll Results/);
  assert.match(md, /Interoperability: \*\*7\*\* \(70%\)/);
  assert.match(md, /## Action Items & Owners/);
  assert.match(md, /- \[x\] \*\*Build Draw\.io XML exporter\*\* — _Maya_/);
  assert.match(md, /- \[ \] \*\*QA Workshop reports\*\* — _Liam_/);
});

test('exportVotingResultsToCsv and exportWorkshopFacilitationMarkdown redact peer votes in blindMode and include Frames & Open Comments', () => {
  const s1 = createExcalidrawElement({
    id: 'st_blind_1',
    type: 'sticky',
    x: 0,
    y: 0,
    width: 180,
    height: 150,
    text: 'Peer top-voted secret card',
    votes: 9,
  });
  const s2 = createExcalidrawElement({
    id: 'st_blind_2',
    type: 'sticky',
    x: 200,
    y: 0,
    width: 180,
    height: 150,
    text: 'My own voted card',
    votes: 5,
  });
  const frame = createExcalidrawElement({
    id: 'fr_1',
    type: 'frame',
    x: -40,
    y: -40,
    width: 500,
    height: 300,
    frameName: 'Cluster Alpha',
  });

  const blindCsv = exportVotingResultsToCsv([s1, s2], 'Blind Round', {
    blindMode: true,
    myVotesByElement: { st_blind_2: 1 },
  });
  assert.doesNotMatch(blindCsv, /Peer top-voted secret card/);
  assert.match(blindCsv, /My own voted card.*1,100%/);

  const blindMd = exportWorkshopFacilitationMarkdown([s1, s2, frame], {
    boardTitle: 'Blind Board',
    votingPrompt: 'Blind Round',
    blindMode: true,
    myVotesByElement: { st_blind_2: 1 },
    comments: [
      {
        id: 'cmt_1',
        x: 50,
        y: 50,
        resolved: false,
        createdAt: 'Just now',
        anchoredLabel: 'My own voted card',
        messages: [{ id: 'm1', author: 'Maya', avatarColor: '#6366F1', text: 'Ship this in Sprint 14', timestamp: 'Just now' }],
      },
    ],
  });
  assert.match(blindMd, /Blind Voting is active/);
  assert.doesNotMatch(blindMd, /Peer top-voted secret card/);
  assert.match(blindMd, /## Board Frames & Clusters/);
  assert.match(blindMd, /Cluster Alpha/);
  assert.match(blindMd, /## Open Comments/);
  assert.match(blindMd, /Ship this in Sprint 14/);
});
