import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ShieldCheck, Lock, EyeOff, FileCheck2, UserCheck, X, CheckCircle2 } from 'lucide-react';

interface PrivacyNoticeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAccept?: () => void;
}

export const PrivacyNoticeModal: React.FC<PrivacyNoticeModalProps> = ({
  isOpen,
  onClose,
  onAccept,
}) => {
  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-[#3D2B24]/50 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="privacy-modal-title"
        >
          <motion.div
            initial={{ opacity: 0, y: 40, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 30, scale: 0.98 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
            className="w-full max-w-xl max-h-[90vh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-[#FFFDFB] border border-[#E6DDD1] shadow-2xl overflow-hidden text-[#3D2B24]"
          >
            {/* Cabecera cálida */}
            <div className="flex items-start justify-between gap-3 px-6 py-5 bg-[#F9F6F1] border-b border-[#E6DDD1]">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-[#F5E4E2] text-[#C97A73] flex items-center justify-center shrink-0 shadow-2xs">
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <div>
                  <span className="inline-block text-[11px] font-semibold uppercase tracking-wider text-[#C97A73] bg-[#F5E4E2]/70 px-2.5 py-0.5 rounded-full mb-1">
                    Ley Nacional N.° 25.326 · Sección 12
                  </span>
                  <h2
                    id="privacy-modal-title"
                    className="text-lg sm:text-xl font-bold text-[#3D2B24] leading-tight"
                  >
                    Aviso de Privacidad y Confidencialidad
                  </h2>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-full text-[#6B5146] hover:text-[#3D2B24] hover:bg-[#F2ECE1] transition-colors"
                aria-label="Cerrar aviso de privacidad"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Cuerpo desplazable */}
            <div className="p-6 overflow-y-auto space-y-4 text-sm leading-relaxed text-[#6B5146]">
              <p className="text-[#3D2B24] font-medium bg-[#F9F6F1] p-3.5 rounded-2xl border border-[#E6DDD1]">
                La protección de la identidad, privacidad y bienestar de los niños, niñas,
                adolescentes y sus familias es un pilar ético fundamental de nuestro espacio
                psicopedagógico.
              </p>

              <div className="space-y-3.5">
                <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-[#FFFDFB] border border-[#F2ECE1]">
                  <UserCheck className="w-5 h-5 text-[#C97A73] shrink-0 mt-0.5" />
                  <div>
                    <h3 className="font-semibold text-[#3D2B24] mb-0.5">
                      1. Responsable del Tratamiento de Datos
                    </h3>
                    <p>
                      Los datos ingresados son administrados de forma exclusiva y confidencial por la{' '}
                      <strong className="text-[#3D2B24]">
                        Lic. María Paulina Arias — Licenciada en Psicopedagogía (M.P. 2930)
                      </strong>
                      , bajo secreto profesional.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-[#FFFDFB] border border-[#F2ECE1]">
                  <FileCheck2 className="w-5 h-5 text-[#C97A73] shrink-0 mt-0.5" />
                  <div>
                    <h3 className="font-semibold text-[#3D2B24] mb-0.5">
                      2. Datos Recopilados y Finalidad Exclusiva
                    </h3>
                    <p>
                      Únicamente se solicitan datos de contacto del adulto responsable (nombre,
                      vínculo, WhatsApp y correo opcional) y datos identificatorios básicos del
                      paciente (nombre, fecha de nacimiento, escolaridad y modalidad). Su única
                      finalidad es organizar la <strong>Agenda Anual 2027</strong> y coordinar los
                      turnos semanales fijos.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-[#F5E4E2]/35 border border-[#C97A73]/30">
                  <Lock className="w-5 h-5 text-[#C97A73] shrink-0 mt-0.5" />
                  <div>
                    <h3 className="font-semibold text-[#3D2B24] mb-0.5">
                      3. Sin Diagnósticos ni Historia Clínica en la Web
                    </h3>
                    <p>
                      Este formulario digital <strong>no solicita diagnósticos clínicos</strong>,
                      informes médicos ni antecedentes sensibles. Toda información clínica o
                      psicopedagógica se aborda exclusivamente de manera presencial o en entrevista
                      privada con la profesional.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-[#FFFDFB] border border-[#F2ECE1]">
                  <EyeOff className="w-5 h-5 text-[#C97A73] shrink-0 mt-0.5" />
                  <div>
                    <h3 className="font-semibold text-[#3D2B24] mb-0.5">
                      4. Reserva Absoluta frente a Terceros
                    </h3>
                    <p>
                      Ninguna familia ni visitante del portal puede ver nombres, horarios ocupados ni
                      datos de otros pacientes. La vista pública muestra únicamente bloques horarios
                      disponibles sin información personal asociada.
                    </p>
                  </div>
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-[#F9F6F1] border border-[#E6DDD1] text-xs text-[#6B5146]">
                <strong className="text-[#3D2B24]">Derechos ARCO (Ley 25.326):</strong> El adulto
                responsable puede solicitar en cualquier momento la actualización, rectificación o
                eliminación total de los datos registrados escribiendo directamente al WhatsApp
                profesional de la Lic. María Paulina Arias.
              </div>
            </div>

            {/* Pie de acciones */}
            <div className="px-6 py-4 bg-[#F9F6F1] border-t border-[#E6DDD1] flex flex-col-reverse sm:flex-row items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl border border-[#D8Cbc0] text-sm font-medium text-[#6B5146] hover:bg-[#F2ECE1] hover:text-[#3D2B24] transition-colors"
              >
                Cerrar
              </button>
              {onAccept && (
                <button
                  type="button"
                  onClick={() => {
                    onAccept();
                    onClose();
                  }}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#C97A73] hover:bg-[#b56962] text-white text-sm font-semibold shadow-sm transition-colors cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Comprendo y acepto el aviso
                </button>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
