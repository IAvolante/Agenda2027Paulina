import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

export function calculateAge(birthDateStr: string): {
  years: number;
  months: number;
  label: string;
} {
  if (!birthDateStr || !/^\d{4}-\d{2}-\d{2}/.test(birthDateStr)) {
    return { years: 0, months: 0, label: 'Sin fecha' };
  }

  const [yearStr, monthStr, dayStr] = birthDateStr.slice(0, 10).split('-');
  const birthYear = Number(yearStr);
  const birthMonth = Number(monthStr) - 1;
  const birthDay = Number(dayStr);

  if (Number.isNaN(birthYear) || Number.isNaN(birthMonth) || Number.isNaN(birthDay)) {
    return { years: 0, months: 0, label: 'Sin fecha' };
  }

  const now = new Date();
  let years = now.getFullYear() - birthYear;
  let months = now.getMonth() - birthMonth;

  if (now.getDate() < birthDay) {
    months -= 1;
  }

  if (months < 0) {
    years -= 1;
    months += 12;
  }

  if (years < 0) {
    return { years: 0, months: 0, label: '0 años' };
  }

  const yearLabel = `${years} ${years === 1 ? 'año' : 'años'}`;
  const monthLabel = `${months} ${months === 1 ? 'mes' : 'meses'}`;

  let label = yearLabel;
  if (years > 0 && months > 0) {
    label = `${yearLabel}, ${monthLabel}`;
  } else if (years === 0) {
    label = monthLabel;
  }

  return { years, months, label };
}

export function formatCurrencyARS(amount: number): string {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  const formatted = new Intl.NumberFormat('es-AR', {
    maximumFractionDigits: 0,
  }).format(Math.round(safeAmount));
  return `$ ${formatted}`;
}

export function formatDateAR(dateStr: string): string {
  if (!dateStr) return '-';
  const clean = dateStr.slice(0, 10);
  const parts = clean.split('-');
  if (parts.length !== 3) return dateStr;
  const [year, month, day] = parts;
  return `${day}/${month}/${year}`;
}

export function generateId(prefix = 'id'): string {
  const randomPart = Math.random().toString(36).substring(2, 8);
  const timePart = Date.now().toString(36).slice(-4);
  return `${prefix}-${timePart}-${randomPart}`;
}
