/** The throwing area: the largest square in the middle, the same one that the camera view shows. */
export function throwingArea(width: number, height: number) {
  const size = Math.min(width, height);
  return { x: Math.floor((width - size) / 2), y: Math.floor((height - size) / 2), size };
}

/** The throwing area of the newest camera picture, or null when there is no picture. */
export async function grabFrame(video: HTMLVideoElement | null): Promise<ImageBitmap | null> {
  if (!video || video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA || !video.videoWidth) {
    return null;
  }
  const { x, y, size } = throwingArea(video.videoWidth, video.videoHeight);
  // Fails when the camera stops at this very moment.
  return createImageBitmap(video, x, y, size, size).catch(() => null);
}

/** Saves the throwing area as a photo on this phone. It is not sent anywhere. */
export async function saveFrame(video: HTMLVideoElement | null, name: string): Promise<boolean> {
  const frame = await grabFrame(video);
  if (!frame) return false;
  const canvas = document.createElement('canvas');
  canvas.width = frame.width;
  canvas.height = frame.height;
  canvas.getContext('2d')?.drawImage(frame, 0, 0);
  frame.close();
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/jpeg', 0.95),
  );
  if (!blob) return false;
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
  return true;
}
