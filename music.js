/**
 * Christmas Music Box Synthesizer (Web Audio API)
 * Zero external MP3 dependencies — crystalline music-box celesta + warm pad.
 */

const NOTE_FREQ = {
  C3: 130.81, D3: 146.83, E3: 164.81, F3: 174.61, G3: 196.0, A3: 220.0, B3: 246.94,
  C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.0, A4: 440.0, Bb4: 466.16, B4: 493.88,
  C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880.0, B5: 987.77,
  C6: 1046.5,
};

export const TRACK_META = {
  'silent-night': {
    name: '平安夜',
    en: 'Silent Night',
    bpm: 92,
    // [melodyNote, beats, optionalBassNote]
    notes: [
      ['G4', 1.5, 'C3'], ['A4', 0.5], ['G4', 1], ['E4', 3, 'C3'],
      ['G4', 1.5, 'C3'], ['A4', 0.5], ['G4', 1], ['E4', 3, 'C3'],
      ['D5', 2, 'G3'], ['D5', 1], ['B4', 3, 'G3'],
      ['C5', 2, 'C3'], ['C5', 1], ['G4', 3, 'C3'],
      ['A4', 2, 'F3'], ['A4', 1], ['C5', 1.5, 'F3'], ['B4', 0.5], ['A4', 1],
      ['G4', 1.5, 'C3'], ['A4', 0.5], ['G4', 1], ['E4', 3, 'C3'],
      ['A4', 2, 'F3'], ['A4', 1], ['C5', 1.5, 'F3'], ['B4', 0.5], ['A4', 1],
      ['G4', 1.5, 'C3'], ['A4', 0.5], ['G4', 1], ['E4', 3, 'C3'],
      ['D5', 2, 'G3'], ['D5', 1], ['F5', 1.5, 'G3'], ['D5', 0.5], ['B4', 1],
      ['C5', 3, 'C3'], ['E5', 3, 'C3'],
      ['C5', 1, 'G3'], ['G4', 1], ['E4', 1], ['G4', 1.5, 'G3'], ['F4', 0.5], ['D4', 1],
      ['C4', 4, 'C3'], [null, 2],
    ],
  },
  'merry-xmas': {
    name: '祝你圣诞快乐',
    en: 'We Wish You a Merry Christmas',
    bpm: 132,
    notes: [
      ['G4', 1, 'C3'],
      ['C5', 1, 'C3'], ['C5', 0.5], ['D5', 0.5], ['C5', 0.5], ['B4', 0.5],
      ['A4', 1, 'F3'], ['A4', 1], ['A4', 1],
      ['D5', 1, 'G3'], ['D5', 0.5], ['E5', 0.5], ['D5', 0.5], ['C5', 0.5],
      ['B4', 1, 'G3'], ['G4', 1], ['G4', 1],
      ['E5', 1, 'C3'], ['E5', 0.5], ['F5', 0.5], ['E5', 0.5], ['D5', 0.5],
      ['C5', 1, 'A3'], ['A4', 1], ['G4', 0.5], ['G4', 0.5],
      ['A4', 1, 'F3'], ['D5', 1, 'G3'], ['B4', 1],
      ['C5', 2, 'C3'], ['G4', 1],
      ['C5', 1, 'C3'], ['C5', 1], ['C5', 1], ['B4', 2, 'G3'], ['B4', 1],
      ['C5', 1, 'A3'], ['B4', 1], ['A4', 1], ['G4', 2, 'E3'], ['D5', 1],
      ['E5', 1, 'C3'], ['D5', 0.5], ['D5', 0.5], ['C5', 0.5], ['C5', 0.5],
      ['G5', 1, 'G3'], ['G4', 1], ['G4', 0.5], ['G4', 0.5],
      ['A4', 1, 'F3'], ['D5', 1, 'G3'], ['B4', 1],
      ['C5', 3, 'C3'], [null, 1],
    ],
  },
  'jingle-bells': {
    name: '铃儿响叮当',
    en: 'Jingle Bells',
    bpm: 146,
    notes: [
      ['E5', 1, 'C3'], ['E5', 1], ['E5', 2, 'C3'],
      ['E5', 1, 'C3'], ['E5', 1], ['E5', 2, 'C3'],
      ['E5', 1, 'C3'], ['G5', 1], ['C5', 1.5, 'C3'], ['D5', 0.5],
      ['E5', 4, 'C3'],
      ['F5', 1, 'F3'], ['F5', 1], ['F5', 1.5, 'F3'], ['F5', 0.5],
      ['F5', 1, 'C3'], ['E5', 1], ['E5', 1], ['E5', 0.5], ['E5', 0.5],
      ['E5', 1, 'G3'], ['D5', 1], ['D5', 1], ['E5', 1],
      ['D5', 2, 'G3'], ['G5', 2, 'G3'],
      ['E5', 1, 'C3'], ['E5', 1], ['E5', 2, 'C3'],
      ['E5', 1, 'C3'], ['E5', 1], ['E5', 2, 'C3'],
      ['E5', 1, 'C3'], ['G5', 1], ['C5', 1.5, 'C3'], ['D5', 0.5],
      ['E5', 4, 'C3'],
      ['F5', 1, 'F3'], ['F5', 1], ['F5', 1.5, 'F3'], ['F5', 0.5],
      ['F5', 1, 'C3'], ['E5', 1], ['E5', 1], ['E5', 0.5], ['E5', 0.5],
      ['G5', 1, 'G3'], ['G5', 1], ['F5', 1], ['D5', 1],
      ['C5', 3.5, 'C3'], [null, 1.5],
    ],
  },
};

export class ChristmasMusicBox {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.playing = false;
    this.trackId = 'silent-night';
    this.noteIndex = 0;
    this.timerId = null;
  }

  _ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return false;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.28;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    return true;
  }

  _playBellNote(freq, startTime, duration, isBass = false) {
    if (!this.ctx || !freq) return;

    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    if (isBass) {
      osc1.type = 'sine';
      osc2.type = 'triangle';
      osc1.frequency.setValueAtTime(freq, startTime);
      osc2.frequency.setValueAtTime(freq * 2, startTime);

      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.linearRampToValueAtTime(0.22, startTime + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0008, startTime + Math.max(duration * 1.4, 1.1));
    } else {
      // Music box tine: crisp attack, bell overtone shimmer
      osc1.type = 'sine';
      osc2.type = 'sine';
      osc1.frequency.setValueAtTime(freq, startTime);
      osc2.frequency.setValueAtTime(freq * 3, startTime);

      const overtoneGain = this.ctx.createGain();
      overtoneGain.gain.setValueAtTime(0.16, startTime);
      overtoneGain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.25);

      osc2.connect(overtoneGain);
      overtoneGain.connect(gain);

      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.linearRampToValueAtTime(0.42, startTime + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0008, startTime + Math.max(duration * 1.65, 1.15));
    }

    osc1.connect(gain);
    if (isBass) {
      const subGain = this.ctx.createGain();
      subGain.gain.value = 0.14;
      osc2.connect(subGain);
      subGain.connect(gain);
    }
    gain.connect(this.masterGain);

    const stopAt = startTime + Math.max(duration * 1.75, 1.3);
    osc1.start(startTime);
    osc2.start(startTime);
    osc1.stop(stopAt);
    osc2.stop(stopAt);
  }

  _scheduleNext() {
    if (!this.playing || !this.ctx) return;

    const track = TRACK_META[this.trackId] || TRACK_META['silent-night'];
    const beatSec = 60 / track.bpm;
    const entry = track.notes[this.noteIndex];
    const [noteName, beats, bassName] = entry;
    const durSec = beats * beatSec;
    const now = this.ctx.currentTime + 0.02;

    if (noteName && NOTE_FREQ[noteName]) {
      this._playBellNote(NOTE_FREQ[noteName], now, durSec, false);
    }
    if (bassName && NOTE_FREQ[bassName]) {
      this._playBellNote(NOTE_FREQ[bassName], now, durSec * 1.5, true);
    }

    this.noteIndex = (this.noteIndex + 1) % track.notes.length;
    this.timerId = window.setTimeout(() => this._scheduleNext(), durSec * 1000);
  }

  setTrack(trackId) {
    if (!TRACK_META[trackId]) return;
    const wasPlaying = this.playing;
    this.trackId = trackId;
    this.noteIndex = 0;
    if (wasPlaying) {
      window.clearTimeout(this.timerId);
      this._scheduleNext();
    }
  }

  play() {
    if (!this._ensureContext()) return false;
    if (this.playing) return true;
    this.playing = true;
    this._scheduleNext();
    return true;
  }

  pause() {
    this.playing = false;
    window.clearTimeout(this.timerId);
    this.timerId = null;
  }

  toggle() {
    if (this.playing) {
      this.pause();
      return false;
    }
    return this.play();
  }

  isPlaying() {
    return this.playing;
  }
}
