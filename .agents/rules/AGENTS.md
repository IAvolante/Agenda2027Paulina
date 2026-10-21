# Reglas de Proyecto y Roster de Subagentes · Agenda Digital 2027 (Lic. María Paulina Arias · M.P. 2930)

Este proyecto utiliza una arquitectura multi-agente con **Antigravity Custom Subagents** ubicados en `.agents/agents/`:

1. **`scheduling-domain-engine`**: Motor de intervalos dinámicos (40 min por defecto, 60 min y duraciones personalizadas sin grilla rígida), validación anti-solapamiento, persistencia híbrida Supabase + LocalStorage y utilidades de WhatsApp/Exportación.
2. **`family-portal-specialist`**: Portal público Mobile-First para las familias (Pantallas A, B y C, Etapas 1 y 2, Lista de Espera y Aviso de Privacidad sin datos clínicos sensibles).
3. **`clinical-dashboard-architect`**: Panel privado de administración de la Lic. María Paulina Arias (Pantalla D, vistas Día/Semana/Mes 2027, bandeja de aprobaciones, directorio de pacientes, control de honorarios/pagos, recuperaciones y bloqueos).
4. **`qa-privacy-auditor`**: Auditoría funcional de las reglas de negocio (Sección 14 del documento), privacidad de menores y compilación limpia en TypeScript + Vite.

## Reglas Inquebrantables del Dominio
- **Identidad visual**: Paleta cálida en tonos **beige (`#F9F6F1`, `#F2ECE1`), blanco cálido (`#FFFDFB`), rosa empolvado (`#C97A73`, `#F5E4E2`) y marrón cálido (`#3D2B24`, `#6B5146`)**.
- **Regla horaria base**: Lunes, miércoles y viernes de `14:00` a `20:00` (configurable), sesiones predeterminadas de `40 minutos` consecutivas y excepciones de `60 minutos` u otra duración personalizada.
- **Privacidad estricta**: La vista pública nunca muestra nombres ni datos de otros pacientes, ni solicita diagnósticos clínicos.
