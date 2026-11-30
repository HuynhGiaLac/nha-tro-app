import { useEffect, useState } from 'react';

// Nút "Cài đặt ứng dụng" (PWA). Chỉ hiện khi trình duyệt cho phép cài
// (Chrome/Edge trên Windows, Android) và app chưa được cài.
let savedPrompt = null;
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    savedPrompt = e;
    window.dispatchEvent(new Event('pwa-installable'));
  });
}

const isInstalled = () =>
  window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;

export default function InstallButton({ className = 'btn btn-ghost' }) {
  const [canInstall, setCanInstall] = useState(!!savedPrompt && !isInstalled());

  useEffect(() => {
    const on = () => setCanInstall(!isInstalled());
    const done = () => { savedPrompt = null; setCanInstall(false); };
    window.addEventListener('pwa-installable', on);
    window.addEventListener('appinstalled', done);
    return () => {
      window.removeEventListener('pwa-installable', on);
      window.removeEventListener('appinstalled', done);
    };
  }, []);

  if (!canInstall) return null;

  const install = async () => {
    if (!savedPrompt) return;
    savedPrompt.prompt();
    await savedPrompt.userChoice;
    savedPrompt = null;
    setCanInstall(false);
  };

  return (
    <button type="button" className={className} onClick={install} title="Cài app lên máy tính hoặc điện thoại">
      ⬇ Cài đặt ứng dụng
    </button>
  );
}
