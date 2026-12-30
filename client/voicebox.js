// The parts of voice chat that run on the sound thread, so voices don't stutter when a frame takes long to draw.
import { VOICE } from '../shared/config.js';
import { Queue, RATE } from './flow.js';

const SIZE = VOICE.piece * RATE;

// Cuts what the microphone hears into pieces
registerProcessor('ear', class extends AudioWorkletProcessor {
  constructor() {
    super();
    this.piece = new Float32Array(SIZE);
    this.n = 0;
    this.port.onmessage = () => { this.over = true; };
  }
  process([[sound]]) {
    if (sound) for (const v of sound) {
      this.piece[this.n++] = v;
      if (this.n < SIZE) continue;
      this.port.postMessage(this.piece, [this.piece.buffer]);
      this.piece = new Float32Array(SIZE);
      this.n = 0;
    }
    return !this.over;
  }
});

// Turns the pieces of one friend's voice back into sound
registerProcessor('mouth', class extends AudioWorkletProcessor {
  constructor() {
    super();
    this.queue = new Queue();
    this.port.onmessage = ({ data }) => { if (data) this.queue.push(data); else this.over = true; };
  }
  process(_, [[out]]) {
    this.queue.pull(out);
    return !this.over;
  }
});
