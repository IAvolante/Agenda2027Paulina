import React, { useState, useEffect } from 'react';
import { Toaster } from 'sonner';
import {
  CalendarHeart,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Share2,
  Check,
  Bell,
} from 'lucide-react';
import { AgendaProvider, useAgenda } from '@/context/AgendaContext';
import { PublicPortal } from '@/components/public/PublicPortal';
import { AdminDashboard } from '@/components/admin/AdminDashboard';

function AgendaShell() {
  const { config, appointments, isSupabaseConnected } = useAgenda();
  const [activeSurface, setActiveSurface] = useState<'public' | 'admin'>('public');
  const [copiedLink, setCopiedLink] = useState(false);

  // Detectar si se abrió con ?panel=admin en la URL
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('panel') === 'admin') {
      setActiveSurface('admin');
    }
  }, []);

  const pendingCount = appointments.filter((a) => a.status === 'pendiente').length;

  const handleCopyFamilyLink = () => {
    const url = `${window.location.origin}${window.location.pathname}`;
    navigator.clipboard.writeText(url);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F9F6F1] text-[#3D2B24]">
      {/* Barra superior institucional y conmutador de vista (Oculta al imprimir PDF) */}
      <header className="no-print sticky top-0 z-40 border-b border-[#E5DCD0] bg-[#FFFDFB]/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          {/* Identidad de la Lic. María Paulina Arias */}
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#D99B96] to-[#B86B64] flex items-center justify-center text-white shadow-sm shrink-0">
              <CalendarHeart className="w-5 h-5" />
            </div>
            <div className="truncate">
              <div className="flex items-center gap-2">
                <span className="font-serif-editorial font-semibold text-base sm:text-lg text-[#3D2B24] truncate">
                  {config.professionalName}
                </span>
                <span className="hidden md:inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#F2ECE1] text-[#6B5146] border border-[#E5DCD0]">
                  {config.licenseNumber}
                </span>
              </div>
              <p className="text-xs text-[#7E6256] truncate">
                Agenda Digital 2027 · {config.specialty}
              </p>
            </div>
          </div>

          {/* Conmutador Vista Familias vs Panel Profesional */}
          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={handleCopyFamilyLink}
              className="hidden lg:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-[#F4EFE7] hover:bg-[#EAE1D3] text-[#5C4338] border border-[#E2D6C5] transition-colors cursor-pointer"
              title="Copiar enlace para enviar a las familias por WhatsApp"
            >
              {copiedLink ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-700" />
                  <span>Enlace copiado</span>
                </>
              ) : (
                <>
                  <Share2 className="w-3.5 h-3.5 text-[#C97A73]" />
                  <span>Copiar link Familias</span>
                </>
              )}
            </button>

            <div className="inline-flex p-1 rounded-2xl bg-[#F1EAE0] border border-[#E2D6C5]">
              <button
                type="button"
                onClick={() => setActiveSurface('public')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs sm:text-sm font-medium transition-all cursor-pointer ${
                  activeSurface === 'public'
                    ? 'bg-[#FFFDFB] text-[#3D2B24] shadow-sm border border-[#E5DCD0]'
                    : 'text-[#6B5146] hover:text-[#3D2B24]'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5 text-[#C97A73]" />
                <span>Vista Familias</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveSurface('admin')}
                className={`relative flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs sm:text-sm font-medium transition-all cursor-pointer ${
                  activeSurface === 'admin'
                    ? 'bg-[#3D2B24] text-[#FFFDFB] shadow-sm'
                    : 'text-[#6B5146] hover:text-[#3D2B24]'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5 text-[#E8C5C1]" />
                <span>Panel Lic. Paulina</span>
                {pendingCount > 0 && (
                  <span
                    className={`ml-1 inline-flex items-center justify-center min-w-5 h-5 px-1.5 rounded-full text-[11px] font-bold ${
                      activeSurface === 'admin'
                        ? 'bg-[#D99B96] text-[#3D2B24]'
                        : 'bg-[#C97A73] text-white'
                    }`}
                  >
                    {pendingCount}
                  </span>
                )}
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Contenido Principal */}
      <main className="flex-1">
        {activeSurface === 'public' ? (
          <PublicPortal onSwitchToAdmin={() => setActiveSurface('admin')} />
        ) : (
          <AdminDashboard onSwitchToPublic={() => setActiveSurface('public')} />
        )}
      </main>

      {/* Pie de página institucional */}
      <footer className="no-print border-t border-[#E5DCD0] bg-[#F4EFE7]/70 py-5 px-4 text-center text-xs text-[#7E6256]">
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <p className="font-medium text-[#5C4338]">
            {config.professionalName} · Psicopedagogía ({config.licenseNumber}) · Agenda Digital 2027
          </p>
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5">
              <span
                className={`w-2 h-2 rounded-full ${
                  isSupabaseConnected ? 'bg-emerald-600' : 'bg-[#C97A73]'
                }`}
              />
              {isSupabaseConnected
                ? 'Sincronizado con Supabase Cloud'
                : 'Modo Persistencia Local Activa (Listo para Supabase)'}
            </span>
            <span>·</span>
            <span>Protección de datos Ley 25.326</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <AgendaProvider>
      <Toaster
        position="top-center"
        richColors
        toastOptions={{
          style: {
            background: '#FFFDFB',
            border: '1px solid #E5DCD0',
            color: '#3D2B24',
            fontFamily: 'Plus Jakarta Sans, sans-serif',
          },
        }}
      />
      <AgendaShell />
    </AgendaProvider>
  );
}
