export type TextSize = 'normal' | 'large' | 'xlarge';

export const TEXT_SIZE_KEY = 'emberfall_text_size';

export const TEXT_SIZE_OPTIONS: { id: TextSize; label: string }[] = [
  { id: 'normal', label: 'Normal' },
  { id: 'large', label: 'Large' },
  { id: 'xlarge', label: 'Extra Large' },
];

function isTextSize(value: string | null): value is TextSize {
  return value === 'normal' || value === 'large' || value === 'xlarge';
}

export function loadTextSize(): TextSize {
  try {
    const saved = window.localStorage.getItem(TEXT_SIZE_KEY);
    return isTextSize(saved) ? saved : 'normal';
  } catch {
    return 'normal';
  }
}

export function applyTextSize(size: TextSize): void {
  if (size === 'normal') {
    delete document.documentElement.dataset.textSize;
  } else {
    document.documentElement.dataset.textSize = size;
  }
}

export function saveTextSize(size: TextSize): void {
  try {
    window.localStorage.setItem(TEXT_SIZE_KEY, size);
  } catch {
    // The choice still applies for this session when storage is blocked.
  }
}
