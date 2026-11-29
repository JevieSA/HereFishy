function estimateDataUrlBytes(dataUrl) {
  const base64 = dataUrl.split(',')[1] || '';
  return Math.ceil((base64.length * 3) / 4);
}

function loadImageFromFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Could not decode image file.'));
      img.src = reader.result;
    };
    reader.onerror = () => reject(new Error('Could not read selected file.'));
    reader.readAsDataURL(file);
  });
}

export async function compressImageFile(file, { maxWidth = 800, maxBytes = 150 * 1024 } = {}) {
  if (!file) {
    throw new Error('No file selected.');
  }
  if (!file.type || !file.type.startsWith('image/')) {
    throw new Error('Please select a valid image file.');
  }

  const img = await loadImageFromFile(file);
  const scale = img.width > maxWidth ? maxWidth / img.width : 1;
  const targetWidth = Math.max(1, Math.round(img.width * scale));
  const targetHeight = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context is not supported.');
  }
  ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

  const qualities = [0.82, 0.68, 0.55, 0.42];
  let result = canvas.toDataURL('image/jpeg', qualities[0]);
  for (let i = 1; i < qualities.length && estimateDataUrlBytes(result) > maxBytes; i += 1) {
    result = canvas.toDataURL('image/jpeg', qualities[i]);
  }

  return {
    dataUrl: result,
    width: targetWidth,
    height: targetHeight,
    bytes: estimateDataUrlBytes(result),
  };
}
