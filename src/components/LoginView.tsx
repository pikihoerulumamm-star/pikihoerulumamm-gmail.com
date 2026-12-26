import { useState } from 'react';
import { GoogleAuthProvider, signInWithPopup } from 'firebase/auth';
import { ShieldCheck, Cloud, History, ArrowRight } from 'lucide-react';
import { auth, googleProvider, setCachedAccessToken } from '../lib/firebase';
import loginHeroImage from '../assets/images/login_car_restoration_1798211939858.jpg';
import { RESTORATION_BG_VIDEO } from '../lib/media';

interface LoginViewProps {
  onAccessToken?: (token: string) => void;
}

export function LoginView({ onAccessToken }: LoginViewProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  const handleGoogleLogin = async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const credential = GoogleAuthProvider.credentialFromResult(result);
      if (credential?.accessToken) {
        setCachedAccessToken(credential.accessToken);
        onAccessToken?.(credential.accessToken);
      }
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setError('Login dibatalkan. Silakan tekan tombol Masuk dengan Google untuk mencoba lagi.');
      } else if (code === 'auth/popup-blocked') {
        setError('Jendela popup diblokir browser. Izinkan popup untuk situs ini lalu coba kembali.');
      } else {
        setError('Gagal masuk dengan akun Google. Periksa koneksi internet dan coba kembali.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen w-full overflow-x-clip bg-[#0A0D12] text-[#F4F5F7] flex flex-col">
      {/* Full-Viewport Looping Classic Car Restoration Video Background */}
      {!imgFailed ? (
        <video
          src={RESTORATION_BG_VIDEO}
          poster={loginHeroImage}
          autoPlay
          loop
          muted
          playsInline
          preload="auto"
          onError={() => setImgFailed(true)}
          className="fixed inset-0 h-full w-full object-cover object-center"
        />
      ) : (
        <img
          src={loginHeroImage}
          alt="Mobil klasik sedang dalam proses restorasi di bengkel Stanley Marthin"
          referrerPolicy="no-referrer"
          className="fixed inset-0 h-full w-full object-cover object-center"
        />
      )}

      {/* Atmospheric Dark Gradient Scrims so the restoration car shines while text stays crisp */}
      <div className="fixed inset-0 bg-gradient-to-r from-[#090C11]/78 via-[#090C11]/45 to-[#090C11]/88" />
      <div className="fixed inset-0 bg-gradient-to-t from-[#090C11]/92 via-[#090C11]/18 to-[#090C11]/55" />

      {/* Content Layer */}
      <div className="relative z-10 flex min-h-screen w-full flex-col justify-between px-6 py-8 sm:px-10 lg:px-14">
        {/* Top Brand Mark */}
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#E59A3C]/50 bg-[#0D1118]/80 backdrop-blur-sm font-display text-xl font-bold tracking-wider text-[#E5A24C]">
              SM
            </div>
            <div>
              <p className="font-display text-2xl sm:text-[26px] font-semibold leading-tight tracking-tight text-[#F1F5F9]">
                Stanley Marthin
              </p>
              <p className="mt-0.5 text-xs font-medium tracking-wide text-[#E5A24C]">
                Classic Automotive Restoration · Purchasing Control
              </p>
            </div>
          </div>
        </header>

        {/* Center Hero Copy (left) + Glass Obsidian Login Card (right) */}
        <main className="my-10 grid grid-cols-1 items-end gap-10 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-7 max-w-xl">
            <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-semibold leading-tight text-[#F1F5F9] [text-wrap:balance] drop-shadow-md">
              Kendali suku cadang untuk setiap proses restorasi.
            </h2>
            <p className="mt-4 text-sm sm:text-base leading-relaxed text-[#E2E8F0]/92 drop-shadow">
              Pantau seluruh PR Outstanding, progres Hunting Order, verifikasi kebutuhan suku cadang langsung bersama tim bengkel, serta sinkronkan data ke Google Sheets dan cloud.
            </p>

            <div className="mt-7 hidden sm:grid grid-cols-3 gap-6 border-t border-white/20 pt-5 max-w-lg">
              <div>
                <p className="text-xs text-[#CBD5E1]">Cakupan Layar</p>
                <p className="mt-1 text-sm font-semibold text-[#F1F5F9]">PR & HO Terpadu</p>
              </div>
              <div>
                <p className="text-xs text-[#CBD5E1]">Integrasi</p>
                <p className="mt-1 text-sm font-semibold text-[#E5A24C]">Google Sheets Live</p>
              </div>
              <div>
                <p className="text-xs text-[#CBD5E1]">Arsip Data</p>
                <p className="mt-1 text-sm font-semibold text-[#F1F5F9]">Cloud & Riwayat</p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 flex lg:justify-end">
            <div className="w-full max-w-md rounded-2xl border border-[#2A3548]/80 bg-[#0B0F17]/86 backdrop-blur-md p-6 sm:p-8 shadow-2xl">
              <p className="text-xs font-medium text-[#E5A24C]">Akses Tim Purchasing</p>
              <h1 className="mt-2 font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#F1F5F9]">
                Masuk ke Dashboard
              </h1>
              <p className="mt-2.5 text-sm text-[#94A3B8] leading-relaxed">
                Gunakan akun Google Anda untuk mengakses data purchasing dan menyinkronkan spreadsheet antar perangkat.
              </p>

              <button
                onClick={() => void handleGoogleLogin()}
                disabled={loading}
                className="mt-6 w-full flex items-center justify-center gap-3 rounded-lg bg-[#E59A3C] px-5 py-3 text-sm font-semibold text-[#0A0D12] transition-colors hover:bg-[#f0a94d] disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
              >
                <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#0A0D12"
                    d="M21.35 11.1h-9.18v2.98h5.27c-.23 1.3-.95 2.4-2.04 3.13v2.6h3.3c1.93-1.78 3.05-4.4 3.05-7.53 0-.4-.04-.8-.1-1.18z"
                  />
                  <path
                    fill="#0A0D12"
                    d="M12.17 22c2.75 0 5.06-.91 6.75-2.46l-3.3-2.6c-.91.61-2.08.98-3.45.98-2.65 0-4.9-1.79-5.7-4.2H3.06v2.68C4.74 19.74 8.19 22 12.17 22z"
                  />
                  <path
                    fill="#0A0D12"
                    d="M6.47 13.72a6.03 6.03 0 0 1 0-3.44V7.6H3.06a9.99 9.99 0 0 0 0 8.8l3.41-2.68z"
                  />
                  <path
                    fill="#0A0D12"
                    d="M12.17 6.08c1.5 0 2.84.52 3.9 1.53l2.92-2.92C17.22 3.04 14.92 2 12.17 2 8.19 2 4.74 4.26 3.06 7.6l3.41 2.68c.8-2.41 3.05-4.2 5.7-4.2z"
                  />
                </svg>
                <span>{loading ? 'Menghubungkan akun...' : 'Masuk dengan Google'}</span>
                {!loading && <ArrowRight className="h-4 w-4 shrink-0" />}
              </button>

              {error && (
                <p className="mt-4 rounded-lg border border-[#7F1D1D] bg-[#450A0A]/60 px-3.5 py-2.5 text-xs text-[#FCA5A5] leading-relaxed">
                  {error}
                </p>
              )}

              <div className="mt-6 space-y-3 border-t border-white/10 pt-5 text-xs text-[#CBD5E1]">
                <div className="flex items-start gap-2.5">
                  <ShieldCheck className="h-4 w-4 text-[#E59A3C] shrink-0 mt-0.5" />
                  <span>Data terisolasi aman per akun Google terverifikasi.</span>
                </div>
                <div className="flex items-start gap-2.5">
                  <Cloud className="h-4 w-4 text-[#E59A3C] shrink-0 mt-0.5" />
                  <span>Otomatis sinkron dengan Cloud Firestore & Google Sheets.</span>
                </div>
                <div className="flex items-start gap-2.5">
                  <History className="h-4 w-4 text-[#E59A3C] shrink-0 mt-0.5" />
                  <span>Riwayat snapshot harian dan detail kontrol PR/HO lengkap.</span>
                </div>
              </div>
            </div>
          </div>
        </main>

        {/* Bottom Footer */}
        <footer className="text-xs text-[#9CA3AF]">
          Stanley Marthin · Daily Monitoring System
        </footer>
      </div>
    </div>
  );
}
