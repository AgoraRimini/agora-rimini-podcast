async function prepareDownload() {
  const status = document.getElementById('status');
  const link = document.getElementById('download');
  const fragment = location.hash.slice(1);
  if (!/^[A-Za-z0-9_-]{43}$/.test(fragment)) {
    status.textContent = 'Apri il link riservato completo per scaricare l’app.';
    return;
  }

  try {
    const raw = Uint8Array.from(atob(fragment.replaceAll('-', '+').replaceAll('_', '/')), c => c.charCodeAt(0));
    const key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
    const response = await fetch('./soundboard-1.0.1.bin', {redirect: 'error'});
    if (!response.ok) throw new Error('Download');
    const data = new Uint8Array(await response.arrayBuffer());
    const apk = await crypto.subtle.decrypt({name: 'AES-GCM', iv: data.slice(0, 12)}, key, data.slice(12));
    link.href = URL.createObjectURL(new Blob([apk], {type: 'application/vnd.android.package-archive'}));
    link.className = 'app-download-button';
    link.hidden = false;
    status.textContent = 'Se il download non parte, tocca Scarica APK.';
    link.click();
  } catch {
    status.textContent = 'Download non riuscito. Controlla il link completo e riprova.';
  }
}

prepareDownload();
