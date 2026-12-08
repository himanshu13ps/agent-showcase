// Record the canvas (plus the synthesised audio) to a WebM file, entirely in the browser.
export function startRecording(canvas, audioStream, name = 'mountain-lake-flight.webm') {
  const stream = canvas.captureStream(30);
  if (audioStream) audioStream.getAudioTracks().forEach((t) => stream.addTrack(t));
  const mime = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'].find((m) => MediaRecorder.isTypeSupported(m));
  const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 14_000_000 }), chunks = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  const done = new Promise((resolve) => {
    rec.onstop = () => {
      const blob = new Blob(chunks, { type: 'video/webm' }), a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000); resolve(blob);
    };
  });
  rec.start(1000);
  return { stop: () => rec.state !== 'inactive' && rec.stop(), done };
}
