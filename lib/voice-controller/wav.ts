const SAMPLE_RATE = 16000;

export function encodeMonoWav(channels: Float32Array[], length: number) {
  const samples = Math.min(length, SAMPLE_RATE * 30);
  const output = new DataView(new ArrayBuffer(44 + samples * 2));
  const label = (at: number, value: string) => {
    for (let i = 0; i < value.length; i++) output.setUint8(at + i, value.charCodeAt(i));
  };
  label(0, 'RIFF');
  output.setUint32(4, 36 + samples * 2, true);
  label(8, 'WAVE');
  label(12, 'fmt ');
  output.setUint32(16, 16, true);
  output.setUint16(20, 1, true);
  output.setUint16(22, 1, true);
  output.setUint32(24, SAMPLE_RATE, true);
  output.setUint32(28, SAMPLE_RATE * 2, true);
  output.setUint16(32, 2, true);
  output.setUint16(34, 16, true);
  label(36, 'data');
  output.setUint32(40, samples * 2, true);
  let signal = 0;
  for (let i = 0; i < samples; i++) {
    const mono = channels.reduce((sum, channel) => sum + channel[i], 0) / channels.length;
    const sample = Math.max(-1, Math.min(1, mono));
    signal += sample * sample;
    output.setInt16(44 + i * 2, Math.round(sample * (sample < 0 ? 32768 : 32767)), true);
  }
  if (samples < SAMPLE_RATE / 5 || Math.sqrt(signal / samples) < 0.001) {
    throw Error('Bản ghi quá ngắn hoặc micro chưa thu được tiếng. Hãy ghi âm lại.');
  }
  return output.buffer;
}

export async function recordingToWav(audio: Blob) {
  const context = new OfflineAudioContext(1, 1, SAMPLE_RATE);
  const buffer = await context.decodeAudioData(await audio.arrayBuffer());
  const channels = Array.from({ length: buffer.numberOfChannels }, (_, index) => buffer.getChannelData(index));
  return new Blob([encodeMonoWav(channels, buffer.length)], { type: 'audio/wav' });
}
