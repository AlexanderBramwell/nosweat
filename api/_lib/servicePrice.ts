export function serviceDurationMinutes(value: number | null | undefined): number {
  if (!value || !Number.isFinite(value)) return 60;
  return value;
}

export function servicePricePence(
  hourlyRate: number | string | null | undefined,
  durationMinutes: number | null | undefined,
): number {
  const rate = typeof hourlyRate === 'number' ? hourlyRate : Number(hourlyRate);
  if (!Number.isFinite(rate) || rate <= 0) return 0;
  return Math.round(rate * 100 * (serviceDurationMinutes(durationMinutes) / 60));
}

export function endTimeFromStart(startTime: string, durationMinutes: number): string {
  const [hours, minutes] = startTime.split(':').map(Number);
  const total = hours * 60 + (minutes || 0) + serviceDurationMinutes(durationMinutes);
  const endHours = Math.floor(total / 60);
  const endMinutes = total % 60;
  return `${String(endHours).padStart(2, '0')}:${String(endMinutes).padStart(2, '0')}`;
}
