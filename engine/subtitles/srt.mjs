// SRT files: LF line endings, UTF-8 without a byte-order mark, timestamps like 00:00:01,250.
import { readFileSync, writeFileSync, renameSync } from 'node:fs';

/** 1.25 → "00:00:01,250" */
export function srtTime(seconds) {
  const ms = Math.max(0, Math.round(seconds * 1000));
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  const r = ms % 1000;
  const two = (n) => String(n).padStart(2, '0');
  return `${two(h)}:${two(m)}:${two(s)},${String(r).padStart(3, '0')}`;
}

/** Cues as SRT text. */
export function toSrt(cues) {
  return cues
    .map((cue, i) => `${i + 1}\n${srtTime(cue.t0)} --> ${srtTime(cue.t1)}\n${cue.text.replace(/\r\n?/g, '\n')}\n`)
    .join('\n');
}

/** SRT text back to cues. */
export function parseSrt(text) {
  const cues = [];
  const time = (s) => {
    const [h, m, rest] = s.split(':');
    const [sec, ms] = rest.split(',');
    return Number(h) * 3600 + Number(m) * 60 + Number(sec) + Number(ms) / 1000;
  };
  for (const block of String(text).replace(/^﻿/, '').replace(/\r\n?/g, '\n').split(/\n{2,}/)) {
    const lines = block.trim().split('\n');
    if (lines.length < 3) continue;
    const m = /^(\S+) --> (\S+)$/.exec(lines[1].trim());
    if (!m) continue;
    cues.push({ t0: time(m[1]), t1: time(m[2]), text: lines.slice(2).join('\n') });
  }
  return cues;
}

/** Write cues to an SRT file, atomically. Returns the path. */
export function writeSrt(file, cues) {
  const temp = `${file}.${process.pid}.tmp`;
  writeFileSync(temp, toSrt(cues), 'utf8');
  renameSync(temp, file);
  return file;
}

/** Read an SRT file as cues. */
export function readSrt(file) {
  return parseSrt(readFileSync(file, 'utf8'));
}
