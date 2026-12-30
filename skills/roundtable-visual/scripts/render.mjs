#!/usr/bin/env node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { spawn } from 'node:child_process';

const SCHEMA_SUMMARY = {
  title: 'Short decision title',
  status: 'ratified | deadlocked',
  headline: 'Single-sentence verdict or blocking decision question (<=18 words)',
  seats: [
    {
      name: 'Seat name',
      mandate: 'Domain rule owned',
      rounds: [{ round: 1, verdict: 'veto | ratify', tag: '<=4 words, <=28 chars' }]
    }
  ],
  bindingSpec: [{ key: 'Rule', value: 'Exact constraint (required when ratified)' }],
  settledConstraints: [{ key: 'Settled', value: 'Agreed point pending tie-breaker (optional when deadlocked)' }],
  deltas: [{ before: 'v0 assumption', after: 'Amended commitment', forcedBy: 'Seat name' }],
  killed: [{ option: 'Rejected path', reason: 'Single kill reason' }],
  risks: [{ risk: 'Accepted trade-off', status: 'Owner or trigger' }],
  actions: ['Next concrete step (ratified only)'],
  deadlockFork: {
    unresolvedVetoes: [{ seat: 'Seat name', collision: 'Exact blocked rule' }],
    options: [
      { label: 'A', choice: 'Path', wins: 'Gain', costs: 'Trade-off', backedBy: 'Seat' },
      { label: 'B', choice: 'Alternative', wins: 'Gain', costs: 'Trade-off', backedBy: 'Seat' }
    ]
  },
  deepDive: { notes: ['Lossless details, full spec, or round log'] }
};

function parseArgs(argv) {
  const opts = { inFile: null, outFile: null, cleanup: false, noOpen: false, terminal: false, schema: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if ((a === '--in' || a === '--input') && argv[i + 1]) opts.inFile = argv[++i];
    else if (a === '--out' && argv[i + 1]) opts.outFile = argv[++i];
    else if (a === '--cleanup') opts.cleanup = true;
    else if (a === '--no-open') opts.noOpen = true;
    else if (a === '--terminal') opts.terminal = true;
    else if (a === '--schema') opts.schema = true;
    else if (a === '-h' || a === '--help') {
      console.log('Usage: node render.mjs [--in <file>] [--out <file>] [--cleanup] [--no-open] [--terminal] [--schema]');
      process.exit(0);
    } else {
      fail(`Unknown or incomplete argument: ${a}`);
    }
  }
  return opts;
}

function fail(msg) {
  process.stderr.write(`Error: ${msg}\n`);
  process.exit(1);
}

function esc(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function wordCount(str) {
  const t = String(str ?? '').trim();
  return t ? t.split(/\s+/).length : 0;
}

function truncate(str, max) {
  const s = String(str ?? '').trim();
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
}

function hasMultipleSentences(str) {
  const cleaned = String(str ?? '')
    .trim()
    .replace(/\b(?:e\.g|i\.e|etc|vs|mr|mrs|ms|dr|jr|sr|no|st)\./gi, 'ABBR')
    .replace(/\bv?\d+(?:\.\d+)+/gi, 'NUM')
    .replace(/[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)*/g, 'IDENT')
    .replace(/\.{2,}/g, ' ');
  return /[.!?؟]\s+\S/.test(cleaned);
}

function checkSingleSentence(val, fieldName, errors) {
  if (typeof val === 'string' && hasMultipleSentences(val)) {
    errors.push(`${fieldName} must be a single sentence (move details to deepDive.notes)`);
  }
}

function validate(data) {
  const errors = [];
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return ['Root payload must be a JSON object'];
  }
  if (typeof data.title !== 'string' || !data.title.trim()) errors.push('title must be a non-empty string');
  if (data.status !== 'ratified' && data.status !== 'deadlocked') {
    errors.push('status must be "ratified" or "deadlocked"');
  }
  if (typeof data.headline !== 'string' || !data.headline.trim()) {
    errors.push('headline must be a non-empty string');
  } else {
    checkSingleSentence(data.headline, 'headline', errors);
  }

  if (!Array.isArray(data.seats) || data.seats.length === 0) {
    errors.push('seats must be a non-empty array');
  }

  const seatMap = new Map();
  let anyRounds = false;
  let anyFinalVeto = false;

  if (Array.isArray(data.seats)) {
    data.seats.forEach((seat, idx) => {
      const p = `seats[${idx}]`;
      if (!seat || typeof seat !== 'object') {
        errors.push(`${p} must be an object`);
        return;
      }
      if (typeof seat.name !== 'string' || !seat.name.trim()) errors.push(`${p}.name required`);
      if (typeof seat.mandate !== 'string' || !seat.mandate.trim()) errors.push(`${p}.mandate required`);

      let finalVerdict = null;
      if (Array.isArray(seat.rounds) && seat.rounds.length > 0) {
        anyRounds = true;
        const sorted = [...seat.rounds].sort((a, b) => (a?.round ?? 0) - (b?.round ?? 0));
        sorted.forEach((r, rIdx) => {
          const rp = `${p}.rounds[${rIdx}]`;
          if (!r || typeof r !== 'object') {
            errors.push(`${rp} must be an object`);
            return;
          }
          if (typeof r.round !== 'number' || !Number.isFinite(r.round) || r.round < 1) {
            errors.push(`${rp}.round must be a number >= 1`);
          }
          if (r.verdict !== 'veto' && r.verdict !== 'ratify') {
            errors.push(`${rp}.verdict must be "veto" or "ratify"`);
          }
          if (typeof r.tag !== 'string' || !r.tag.trim()) {
            errors.push(`${rp}.tag required`);
          } else {
            const wc = wordCount(r.tag);
            if (wc > 4 || r.tag.trim().length > 28) {
              errors.push(`${rp}.tag exceeds SVG limit (<=4 words and <=28 chars; got ${wc}w/${r.tag.trim().length}c)`);
            }
          }
        });
        finalVerdict = sorted[sorted.length - 1]?.verdict ?? null;
        if (finalVerdict === 'veto') anyFinalVeto = true;
      }

      if (typeof seat.name === 'string' && seat.name.trim()) {
        seatMap.set(seat.name.trim().toLowerCase(), { name: seat.name.trim(), finalVerdict });
      }
    });
  }

  if (data.status === 'ratified') {
    if (!Array.isArray(data.bindingSpec) || data.bindingSpec.length === 0) {
      errors.push('bindingSpec must contain at least 1 { key, value } item when status is "ratified"');
    } else {
      data.bindingSpec.forEach((item, i) => {
        if (!item || typeof item.key !== 'string' || !item.key.trim() || typeof item.value !== 'string' || !item.value.trim()) {
          errors.push(`bindingSpec[${i}] requires non-empty key and value strings`);
        }
      });
    }
    if (anyRounds) {
      for (const s of seatMap.values()) {
        if (s.finalVerdict && s.finalVerdict !== 'ratify') {
          errors.push(`status is "ratified" but seat "${s.name}" ended on "${s.finalVerdict}"`);
        }
      }
    }
  }

  if (data.status === 'deadlocked') {
    const fork = data.deadlockFork;
    if (!fork || typeof fork !== 'object') {
      errors.push('deadlockFork is required when status is "deadlocked"');
    } else {
      if (!Array.isArray(fork.unresolvedVetoes) || fork.unresolvedVetoes.length === 0) {
        errors.push('deadlockFork.unresolvedVetoes must contain at least 1 item');
      } else {
        fork.unresolvedVetoes.forEach((v, i) => {
          const vp = `deadlockFork.unresolvedVetoes[${i}]`;
          if (!v || typeof v.seat !== 'string' || !v.seat.trim() || typeof v.collision !== 'string' || !v.collision.trim()) {
            errors.push(`${vp} requires seat and collision`);
            return;
          }
          checkSingleSentence(v.collision, `${vp}.collision`, errors);
          const matched = seatMap.get(v.seat.trim().toLowerCase());
          if (!matched) {
            errors.push(`${vp}.seat "${v.seat}" does not match any declared seat`);
          } else if (matched.finalVerdict && matched.finalVerdict !== 'veto') {
            errors.push(`${vp}.seat "${v.seat}" ended on "${matched.finalVerdict}" instead of "veto"`);
          }
        });
      }
      if (!Array.isArray(fork.options) || fork.options.length < 2) {
        errors.push('deadlockFork.options must contain at least 2 mutually exclusive options');
      } else {
        fork.options.forEach((o, i) => {
          const op = `deadlockFork.options[${i}]`;
          if (!o || typeof o.choice !== 'string' || !o.choice.trim()) errors.push(`${op}.choice required`);
          if (typeof o?.wins !== 'string' || !o.wins.trim()) errors.push(`${op}.wins required`);
          if (typeof o?.costs !== 'string' || !o.costs.trim()) errors.push(`${op}.costs required`);
          checkSingleSentence(o?.choice, `${op}.choice`, errors);
          checkSingleSentence(o?.wins, `${op}.wins`, errors);
          checkSingleSentence(o?.costs, `${op}.costs`, errors);
        });
      }
    }
    if (anyRounds && !anyFinalVeto) {
      errors.push('status is "deadlocked" but no seat ended on a "veto"');
    }
  }

  if (Array.isArray(data.deltas)) {
    data.deltas.forEach((d, i) => {
      if (!d || typeof d.before !== 'string' || typeof d.after !== 'string' || typeof d.forcedBy !== 'string') {
        errors.push(`deltas[${i}] requires before, after, and forcedBy strings`);
      } else {
        checkSingleSentence(d.before, `deltas[${i}].before`, errors);
        checkSingleSentence(d.after, `deltas[${i}].after`, errors);
      }
    });
  }
  if (Array.isArray(data.killed)) {
    data.killed.forEach((k, i) => {
      if (!k || typeof k.option !== 'string' || typeof k.reason !== 'string') {
        errors.push(`killed[${i}] requires option and reason strings`);
      } else {
        checkSingleSentence(k.reason, `killed[${i}].reason`, errors);
      }
    });
  }
  if (Array.isArray(data.risks)) {
    data.risks.forEach((r, i) => {
      if (!r || typeof r.risk !== 'string' || typeof r.status !== 'string') {
        errors.push(`risks[${i}] requires risk and status strings`);
      } else {
        checkSingleSentence(r.risk, `risks[${i}].risk`, errors);
        checkSingleSentence(r.status, `risks[${i}].status`, errors);
      }
    });
  }
  if (Array.isArray(data.actions)) {
    data.actions.forEach((a, i) => {
      if (typeof a !== 'string' || !a.trim()) errors.push(`actions[${i}] must be a non-empty string`);
      else checkSingleSentence(a, `actions[${i}]`, errors);
    });
  }

  return errors;
}

function collectRoundNumbers(seats) {
  const set = new Set();
  for (const s of seats) {
    if (Array.isArray(s.rounds)) {
      for (const r of s.rounds) set.add(r.round);
    }
  }
  return [...set].sort((a, b) => a - b);
}

function buildSvgMatrix(seats, roundNums) {
  if (roundNums.length === 0) {
    const roster = seats
      .map((s) => `<span dir="auto"><strong>${esc(s.name)}</strong> — ${esc(s.mandate)}</span>`)
      .join('');
    return `<div class="compacted-box" dir="auto">Round-by-round log not in context — showing declared seats and final ledger.<div class="seat-roster">${roster}</div></div>`;
  }

  const labelW = 215;
  const colW = 180;
  const gap = 14;
  const rowH = 52;
  const headerH = 32;
  const padX = 10;
  const padB = 10;
  const totalW = padX + labelW + roundNums.length * (colW + gap) + padX;
  const totalH = headerH + seats.length * rowH + padB;

  const parts = [];
  parts.push(
    `<svg viewBox="0 0 ${totalW} ${totalH}" width="${totalW}" height="${totalH}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Seat verdicts across ${roundNums.length} rounds">`
  );
  parts.push(`<style>
    .m-hdr { font: 700 10.5px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; fill: #5C5C5C; letter-spacing: 0.06em; }
    .m-seat { font: 600 12.5px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; fill: #1A1A1A; }
    .m-role { font: 400 10.5px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; fill: #5C5C5C; }
    .m-tag { font: 500 11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; fill: #1A1A1A; }
    .m-veto { font: 700 10px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; fill: #A63A2B; letter-spacing: 0.05em; }
    .m-ratify { font: 700 10px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; fill: #2D6A4F; letter-spacing: 0.05em; }
    .m-na { font: 500 11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; fill: #5C5C5C; }
  </style>`);

  parts.push(`<text x="${padX}" y="19" class="m-hdr">SEAT / MANDATE</text>`);
  roundNums.forEach((rn, ci) => {
    const x = padX + labelW + ci * (colW + gap) + 4;
    parts.push(`<text x="${x}" y="19" class="m-hdr">ROUND ${rn}</text>`);
  });
  parts.push(`<line x1="${padX}" y1="${headerH - 4}" x2="${totalW - padX}" y2="${headerH - 4}" stroke="#E2DFD7" stroke-width="1"/>`);

  seats.forEach((seat, ri) => {
    const y = headerH + ri * rowH;
    const byRound = new Map((seat.rounds || []).map((r) => [r.round, r]));
    const shortName = truncate(seat.name, 24);
    const shortMandate = truncate(seat.mandate, 28);

    parts.push(`<g><title>${esc(seat.name)} — ${esc(seat.mandate)}</title>`);
    parts.push(`<text x="${padX}" y="${y + 21}" class="m-seat">${esc(shortName)}</text>`);
    parts.push(`<text x="${padX}" y="${y + 36}" class="m-role">${esc(shortMandate)}</text></g>`);

    roundNums.forEach((rn, ci) => {
      const x = padX + labelW + ci * (colW + gap);
      const cell = byRound.get(rn);
      if (ci > 0) {
        const lineColor = cell?.verdict === 'ratify' ? '#8FBAA2' : '#D5D1C8';
        parts.push(`<line x1="${x - gap}" y1="${y + 24}" x2="${x}" y2="${y + 24}" stroke="${lineColor}" stroke-width="1.2"/>`);
      }
      if (!cell) {
        parts.push(`<rect x="${x}" y="${y + 5}" width="${colW}" height="38" rx="4" fill="#F2EFE9" stroke="#E2DFD7"/>`);
        parts.push(`<text x="${x + 10}" y="${y + 28}" class="m-na">—</text>`);
        return;
      }
      const isRatify = cell.verdict === 'ratify';
      const fill = isRatify ? '#EDF5F0' : '#FBF0EE';
      const stroke = isRatify ? '#B7D6C5' : '#E6BEB8';
      const badgeCls = isRatify ? 'm-ratify' : 'm-veto';
      const badgeTxt = isRatify ? '✓ RATIFY' : '● VETO';
      const shortTag = truncate(cell.tag, 25);

      parts.push(`<g><title>${esc(seat.name)} · Round ${rn}: ${esc(cell.verdict.toUpperCase())} — ${esc(cell.tag)}</title>`);
      parts.push(`<rect x="${x}" y="${y + 5}" width="${colW}" height="38" rx="4" fill="${fill}" stroke="${stroke}"/>`);
      parts.push(`<text x="${x + 10}" y="${y + 20}" class="${badgeCls}">${badgeTxt}</text>`);
      parts.push(`<text x="${x + 10}" y="${y + 35}" class="m-tag">${esc(shortTag)}</text></g>`);
    });
  });

  parts.push('</svg>');
  return `<div class="svg-wrap">${parts.join('\n')}</div>`;
}

function renderHtmlContent(data, roundNums) {
  const isRatified = data.status === 'ratified';
  const seats = data.seats || [];
  const bindingSpec = Array.isArray(data.bindingSpec) ? data.bindingSpec : [];
  const settled = Array.isArray(data.settledConstraints) ? data.settledConstraints : [];
  const deltas = Array.isArray(data.deltas) ? data.deltas : [];
  const killed = Array.isArray(data.killed) ? data.killed : [];
  const risks = Array.isArray(data.risks) ? data.risks : [];
  const actions = Array.isArray(data.actions) ? data.actions : [];
  const notes = Array.isArray(data.deepDive?.notes) ? data.deepDive.notes : [];

  const visibleSpec = bindingSpec.slice(0, 5);
  const visibleDeltas = deltas.slice(0, 5);
  const visibleKilled = killed.slice(0, 3);
  const visibleRisks = risks.slice(0, 3);
  const visibleActions = actions.slice(0, 4);

  // Soft visible word count across Zones 1-4 (excluding Zone 5 deepDive/overflow)
  const visibleStrings = [
    data.headline,
    ...(isRatified
      ? [...visibleSpec.flatMap((s) => [s.key, s.value]), ...visibleActions]
      : [
          ...(data.deadlockFork?.unresolvedVetoes || []).flatMap((v) => [v.seat, v.collision]),
          ...(data.deadlockFork?.options || []).flatMap((o) => [o.choice, o.wins, o.costs])
        ]),
    ...visibleDeltas.flatMap((d) => [d.before, d.after, d.forcedBy]),
    ...visibleKilled.flatMap((k) => [k.option, k.reason]),
    ...visibleRisks.flatMap((r) => [r.risk, r.status])
  ];
  const visibleWords = visibleStrings.reduce((acc, s) => acc + wordCount(s), 0);

  const roundMeta = roundNums.length > 0 ? `${roundNums.length} round${roundNums.length === 1 ? '' : 's'}` : 'compacted log';
  const sections = [];

  // ZONE 1
  if (isRatified) {
    const railHtml = visibleSpec
      .map(
        (s) =>
          `<div class="spec-cell"><div class="spec-k" dir="auto">${esc(s.key)}</div><div class="spec-v" dir="auto">${esc(s.value)}</div></div>`
      )
      .join('');
    const overflowCue =
      bindingSpec.length > visibleSpec.length
        ? `<div class="overflow-cue">Showing ${visibleSpec.length} of ${bindingSpec.length} binding rules — <a href="#drawer-spec">expand all ${bindingSpec.length} below</a></div>`
        : '';
    sections.push(`<section class="zone">
      <div class="doc-title" dir="auto">${esc(data.title)}</div>
      <div class="status-bar">
        <span class="status-pill ratified">● UNANIMOUSLY RATIFIED</span>
        <span class="meta">${seats.length}/${seats.length} seats · ${roundMeta} · 0 standing objections</span>
      </div>
      <h1 dir="auto">${esc(data.headline)}</h1>
      <div class="spec-rail">${railHtml}</div>
      ${overflowCue}
    </section>`);
  } else {
    const fork = data.deadlockFork;
    const collisionItems = fork.unresolvedVetoes
      .map((v) => `<li dir="auto"><span class="collision-seat">● ${esc(v.seat)}</span>${esc(v.collision)}</li>`)
      .join('');
    const optionCards = fork.options
      .map((o, idx) => {
        const lbl = o.label ? `Option ${o.label}` : `Option ${String.fromCharCode(65 + idx)}`;
        const backed = o.backedBy ? `<span class="fork-seat" dir="auto">${esc(o.backedBy)}</span>` : '';
        return `<div class="fork-card">
          <div class="fork-head"><span class="fork-label">${esc(lbl)}</span>${backed}</div>
          <div class="fork-choice" dir="auto">${esc(o.choice)}</div>
          <ul class="fork-meta">
            <li dir="auto"><strong>Wins</strong>${esc(o.wins)}</li>
            <li dir="auto"><strong>Costs</strong>${esc(o.costs)}</li>
          </ul>
        </div>`;
      })
      .join('');
    const settledHtml =
      settled.length > 0
        ? `<div class="zone-label" style="margin-top:12px">Settled — Pending Tie-Breaker</div>
           <div class="spec-rail settled">${settled
             .slice(0, 5)
             .map(
               (s) =>
                 `<div class="spec-cell"><div class="spec-k" dir="auto">${esc(s.key)}</div><div class="spec-v" dir="auto">${esc(s.value)}</div></div>`
             )
             .join('')}</div>`
        : '';
    sections.push(`<section class="zone">
      <div class="doc-title" dir="auto">${esc(data.title)}</div>
      <div class="status-bar">
        <span class="status-pill deadlocked">▲ ESCALATED DEADLOCK — HUMAN CALL REQUIRED</span>
        <span class="meta">${seats.length} seats · ${roundMeta} · ${fork.unresolvedVetoes.length} open veto${fork.unresolvedVetoes.length === 1 ? '' : 'es'}</span>
      </div>
      <h1 dir="auto">${esc(data.headline)}</h1>
      <ul class="collision-list">${collisionItems}</ul>
      <div class="fork-grid">${optionCards}</div>
      ${settledHtml}
    </section>`);
  }

  // ZONE 2: SVG Matrix
  sections.push(`<section class="zone">
    <div class="zone-label">Tension &amp; Convergence Matrix</div>
    ${buildSvgMatrix(seats, roundNums)}
  </section>`);

  // ZONE 3: Pure Delta Strip
  if (visibleDeltas.length > 0) {
    const rows = visibleDeltas
      .map(
        (d) => `<tr>
        <td class="before-cell" dir="auto">${esc(d.before)}</td>
        <td class="after-cell" dir="auto">${esc(d.after)}</td>
        <td><span class="seat-badge" dir="auto">${esc(d.forcedBy)}</span></td>
      </tr>`
      )
      .join('');
    const more =
      deltas.length > visibleDeltas.length
        ? `<div class="overflow-cue">Showing ${visibleDeltas.length} of ${deltas.length} amendments — <a href="#drawer-overflow">expand remaining ${deltas.length - visibleDeltas.length}</a></div>`
        : '';
    sections.push(`<section class="zone">
      <div class="zone-label">${isRatified ? 'Veto-Driven Delta (v0 → Final)' : 'Partial Amendments Before Deadlock'}</div>
      <table class="delta">
        <thead><tr><th style="width:36%">Before</th><th style="width:46%">After</th><th style="width:18%">Forced By</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
      ${more}
    </section>`);
  } else {
    sections.push(`<section class="zone">
      <div class="zone-label">Veto-Driven Delta</div>
      <div class="empty-note">None recorded.</div>
    </section>`);
  }

  // ZONE 4: Editorial Hairline Strip (3 cols when ratified, 2 cols when deadlocked)
  const killedList =
    visibleKilled.length > 0
      ? `<ul>${visibleKilled.map((k) => `<li dir="auto"><strong>${esc(k.option)}</strong> <span class="sub">— ${esc(k.reason)}</span></li>`).join('')}</ul>`
      : `<div class="empty-note">None recorded.</div>`;
  const killedMore =
    killed.length > visibleKilled.length ? `<div class="overflow-cue">+${killed.length - visibleKilled.length} more in drawer</div>` : '';

  const risksList =
    visibleRisks.length > 0
      ? `<ul>${visibleRisks.map((r) => `<li dir="auto"><strong>${esc(r.risk)}</strong> <span class="sub">— ${esc(r.status)}</span></li>`).join('')}</ul>`
      : `<div class="empty-note">None recorded.</div>`;
  const risksMore =
    risks.length > visibleRisks.length ? `<div class="overflow-cue">+${risks.length - visibleRisks.length} more in drawer</div>` : '';

  if (isRatified) {
    const actList =
      visibleActions.length > 0
        ? `<ul>${visibleActions.map((a) => `<li dir="auto">${esc(a)}</li>`).join('')}</ul>`
        : `<div class="empty-note">None recorded.</div>`;
    const actMore =
      actions.length > visibleActions.length ? `<div class="overflow-cue">+${actions.length - visibleActions.length} more in drawer</div>` : '';
    sections.push(`<section class="zone">
      <div class="strip cols-3">
        <div class="col"><h3 class="h-kill">× Killed Alternatives</h3>${killedList}${killedMore}</div>
        <div class="col"><h3 class="h-risk">▲ Accepted Risks</h3>${risksList}${risksMore}</div>
        <div class="col"><h3 class="h-act">→ Next Actions</h3>${actList}${actMore}</div>
      </div>
    </section>`);
  } else {
    sections.push(`<section class="zone">
      <div class="strip cols-2">
        <div class="col"><h3 class="h-kill">× Killed Alternatives</h3>${killedList}${killedMore}</div>
        <div class="col"><h3 class="h-risk">▲ Open Risks</h3>${risksList}${risksMore}</div>
      </div>
    </section>`);
  }

  // ZONE 5: Collapsed Deep-Dive Drawers
  const drawers = [];
  if (isRatified && bindingSpec.length > 0) {
    const items = bindingSpec
      .map((s) => `<li dir="auto"><strong>${esc(s.key)}:</strong> <code>${esc(s.value)}</code></li>`)
      .join('');
    drawers.push(`<details id="drawer-spec"><summary>All ${bindingSpec.length} Binding Rules (Lossless Spec)</summary><div class="drawer-body"><ol>${items}</ol></div></details>`);
  }
  if (!isRatified && settled.length > 0) {
    const items = settled
      .map((s) => `<li dir="auto"><strong>${esc(s.key)}:</strong> <code>${esc(s.value)}</code></li>`)
      .join('');
    drawers.push(`<details id="drawer-settled"><summary>Settled Constraints — Pending Tie-Breaker (${settled.length})</summary><div class="drawer-body"><ol>${items}</ol></div></details>`);
  }

  const overflowBlocks = [];
  if (deltas.length > visibleDeltas.length) {
    overflowBlocks.push(
      `<strong>Additional Deltas</strong><ul>${deltas
        .slice(visibleDeltas.length)
        .map((d) => `<li dir="auto">${esc(d.before)} → ${esc(d.after)} (${esc(d.forcedBy)})</li>`)
        .join('')}</ul>`
    );
  }
  if (killed.length > visibleKilled.length) {
    overflowBlocks.push(
      `<strong>Additional Killed Alternatives</strong><ul>${killed
        .slice(visibleKilled.length)
        .map((k) => `<li dir="auto"><strong>${esc(k.option)}</strong> — ${esc(k.reason)}</li>`)
        .join('')}</ul>`
    );
  }
  if (risks.length > visibleRisks.length) {
    overflowBlocks.push(
      `<strong>Additional Risks</strong><ul>${risks
        .slice(visibleRisks.length)
        .map((r) => `<li dir="auto"><strong>${esc(r.risk)}</strong> — ${esc(r.status)}</li>`)
        .join('')}</ul>`
    );
  }
  if (isRatified && actions.length > visibleActions.length) {
    overflowBlocks.push(
      `<strong>Additional Next Actions</strong><ol start="${visibleActions.length + 1}">${actions
        .slice(visibleActions.length)
        .map((a) => `<li dir="auto">${esc(a)}</li>`)
        .join('')}</ol>`
    );
  }
  if (overflowBlocks.length > 0) {
    drawers.push(
      `<details id="drawer-overflow"><summary>Additional Items Beyond Above-the-Fold Cap</summary><div class="drawer-body">${overflowBlocks.join('<hr style="border:0;border-top:1px solid #E2DFD7;margin:10px 0">')}</div></details>`
    );
  }

  const seatDetails = seats
    .map((s) => `<li dir="auto"><strong>${esc(s.name)}</strong> — ${esc(s.mandate)}</li>`)
    .join('');
  drawers.push(`<details><summary>Seated Mandates (${seats.length})</summary><div class="drawer-body"><ul>${seatDetails}</ul></div></details>`);

  if (notes.length > 0) {
    const noteItems = notes.map((n) => `<li dir="auto">${esc(n)}</li>`).join('');
    drawers.push(`<details><summary>Deep-Dive Notes &amp; Transcript Excerpts (${notes.length})</summary><div class="drawer-body"><ul>${noteItems}</ul></div></details>`);
  }

  sections.push(`<section class="zone">
    <div class="zone-label">Deep-Dive Drawers</div>
    ${drawers.join('\n')}
  </section>`);

  return { contentHtml: sections.join('\n'), visibleWords };
}

function renderTerminalCard(data, roundNums, fileUrl) {
  const isRatified = data.status === 'ratified';
  const lines = [];
  const roundStr = roundNums.length > 0 ? `${roundNums.length}R` : 'compacted';

  if (isRatified) {
    lines.push(`[RATIFIED · ${data.seats.length}/${data.seats.length} · ${roundStr}] ${data.title}`);
    lines.push(data.headline);
    lines.push('');
    lines.push('Binding Spec:');
    for (const s of (data.bindingSpec || []).slice(0, 6)) {
      lines.push(`  - ${s.key}: ${s.value}`);
    }
    if ((data.bindingSpec || []).length > 6) {
      lines.push(`  (+${data.bindingSpec.length - 6} more in HTML)`);
    }
  } else {
    lines.push(`[DEADLOCKED — HUMAN CALL REQUIRED] ${data.title}`);
    lines.push(data.headline);
    lines.push('');
    lines.push('Unresolved Vetoes:');
    for (const v of data.deadlockFork.unresolvedVetoes) {
      lines.push(`  ● ${v.seat}: ${v.collision}`);
    }
    lines.push('Choose One Path:');
    data.deadlockFork.options.forEach((o, i) => {
      const lbl = o.label || String.fromCharCode(65 + i);
      lines.push(`  [${lbl}] ${o.choice}`);
      lines.push(`      Wins: ${o.wins} | Costs: ${o.costs}`);
    });
  }

  if (Array.isArray(data.deltas) && data.deltas.length > 0) {
    lines.push('');
    lines.push('Key Amendments:');
    for (const d of data.deltas.slice(0, 3)) {
      lines.push(`  Δ ${d.before} -> ${d.after} (${d.forcedBy})`);
    }
  }
  if (Array.isArray(data.killed) && data.killed.length > 0) {
    lines.push(`Killed: ${data.killed.slice(0, 2).map((k) => `${k.option} (${k.reason})`).join('; ')}`);
  }
  if (Array.isArray(data.risks) && data.risks.length > 0) {
    lines.push(`Risks: ${data.risks.slice(0, 2).map((r) => `${r.risk} [${r.status}]`).join('; ')}`);
  }
  if (isRatified && Array.isArray(data.actions) && data.actions.length > 0) {
    lines.push(`Next: ${data.actions.slice(0, 3).join(' | ')}`);
  }
  lines.push('');
  lines.push(`Board: ${fileUrl}`);
  return lines.join('\n');
}

function slugify(str) {
  const s = String(str ?? 'roundtable')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return s || 'roundtable';
}

function isHeadlessEnv() {
  if (process.env.SSH_CONNECTION || process.env.SSH_TTY || process.env.CI) return true;
  if (process.platform === 'linux' && !process.env.DISPLAY && !process.env.WAYLAND_DISPLAY) return true;
  return false;
}

function openInBrowser(fileUrl) {
  try {
    let child;
    if (process.platform === 'win32') {
      child = spawn('cmd', ['/c', 'start', '', fileUrl], { detached: true, stdio: 'ignore', windowsHide: true });
    } else if (process.platform === 'darwin') {
      child = spawn('open', [fileUrl], { detached: true, stdio: 'ignore' });
    } else {
      child = spawn('xdg-open', [fileUrl], { detached: true, stdio: 'ignore' });
    }
    child.on('error', () => {});
    child.unref();
  } catch {
    // Graceful no-op when browser cannot be spawned
  }
}

async function readInput(inFile) {
  let raw = '';
  if (inFile) {
    try {
      raw = fs.readFileSync(inFile, 'utf8');
    } catch (err) {
      fail(`Cannot read --in file "${inFile}": ${err.message}`);
    }
  } else {
    if (process.stdin.isTTY) {
      fail('No input provided. Pass --in <json-file> or pipe JSON to stdin.');
    }
    const chunks = [];
    for await (const chunk of process.stdin) chunks.push(chunk);
    raw = Buffer.concat(chunks).toString('utf8');
  }
  return raw.replace(/^\uFEFF/, '');
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.schema) {
    console.log(JSON.stringify(SCHEMA_SUMMARY, null, 2));
    process.exit(0);
  }

  const raw = await readInput(opts.inFile);
  let data;
  try {
    data = JSON.parse(raw);
  } catch (err) {
    fail(`Invalid JSON: ${err.message}`);
  }

  const errors = validate(data);
  if (errors.length > 0) {
    fail(errors.join('; '));
  }

  const templateUrl = new URL('../assets/template.html', import.meta.url);
  let template;
  try {
    template = fs.readFileSync(templateUrl, 'utf8');
  } catch (err) {
    fail(`Cannot load template at ${templateUrl.href}: ${err.message}`);
  }

  const roundNums = collectRoundNumbers(data.seats);
  const { contentHtml, visibleWords } = renderHtmlContent(data, roundNums);

  if (visibleWords > 280) {
    process.stderr.write(`Warning: visible zones have ${visibleWords} words (target <=280); consider tightening prose.\n`);
  }

  const html = template
    .replace('{{PAGE_TITLE}}', () => esc(`${data.title} — ${data.status.toUpperCase()}`))
    .replace('{{CONTENT}}', () => contentHtml);

  let outPath;
  if (opts.outFile) {
    outPath = path.resolve(opts.outFile);
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
  } else {
    const outDir = path.join(os.tmpdir(), 'roundtable-visual');
    fs.mkdirSync(outDir, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    outPath = path.join(outDir, `${slugify(data.title)}-${stamp}.html`);
  }

  fs.writeFileSync(outPath, html, 'utf8');
  const fileUrl = pathToFileURL(outPath).href;

  if (opts.cleanup && opts.inFile) {
    try {
      fs.unlinkSync(opts.inFile);
    } catch {
      // Ignore cleanup failure
    }
  }

  const headless = isHeadlessEnv();
  if (!opts.noOpen && !headless) {
    openInBrowser(fileUrl);
  }

  if (opts.terminal || headless) {
    console.log(renderTerminalCard(data, roundNums, fileUrl));
  } else {
    console.log(fileUrl);
  }
}

main();
