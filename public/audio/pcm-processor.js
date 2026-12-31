/**
 * AudioWorklet processor: downsamples microphone input to 16 kHz mono Float32
 * and posts RMS level updates so the UI can show live signal/muted state.
 * Audio stays strictly in memory and is never persisted (spec D9).
 */
const TARGET_SAMPLE_RATE = 16000;
const CHUNK_SIZE = 1600; // 100 ms @ 16 kHz

class PcmResamplerProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.ratio = sampleRate / TARGET_SAMPLE_RATE;
    this.buffer = [];
    this.readIndex = 0;
    this.levelCounter = 0;
  }

  process(inputs) {
    const input = inputs[0];
    if (!input || !input[0] || input[0].length === 0) return true;
    const channel = input[0];

    let sumSq = 0;
    for (let i = 0; i < channel.length; i++) {
      sumSq += channel[i] * channel[i];
    }
    this.levelCounter += channel.length;
    if (this.levelCounter >= 2048) {
      const rms = Math.sqrt(sumSq / channel.length);
      this.port.postMessage({ type: 'level', rms });
      this.levelCounter = 0;
    }

    // Simple linear resampling to 16 kHz mono.
    while (this.readIndex < channel.length) {
      const i0 = Math.floor(this.readIndex);
      const i1 = Math.min(channel.length - 1, i0 + 1);
      const frac = this.readIndex - i0;
      const sample = channel[i0] * (1 - frac) + channel[i1] * frac;
      this.buffer.push(sample);
      this.readIndex += this.ratio;

      if (this.buffer.length >= CHUNK_SIZE) {
        const pcm = new Float32Array(this.buffer);
        this.buffer = [];
        this.port.postMessage({ type: 'audio', pcm }, [pcm.buffer]);
      }
    }
    this.readIndex -= channel.length;
    return true;
  }
}

registerProcessor('pcm-resampler-processor', PcmResamplerProcessor);
