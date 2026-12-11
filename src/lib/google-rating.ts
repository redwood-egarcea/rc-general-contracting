import snapshot from '../content/google-rating.json' with { type: 'json' };

export type GoogleRating = typeof snapshot;

export function isGoogleRating(value: unknown): value is GoogleRating {
  if (!value || typeof value !== 'object') return false;
  const data = value as Partial<GoogleRating>;
  return (
    data.profileId === snapshot.profileId &&
    typeof data.rating === 'number' &&
    Number.isFinite(data.rating) &&
    data.rating >= 0 &&
    data.rating <= 5 &&
    typeof data.reviewCount === 'number' &&
    Number.isSafeInteger(data.reviewCount) &&
    data.reviewCount >= 0 &&
    (data.reviewCount === 0 ? data.rating === 0 : data.rating >= 1) &&
    typeof data.checkedOn === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(data.checkedOn) &&
    Number.isFinite(Date.parse(data.checkedOn)) &&
    new Date(data.checkedOn).toISOString().slice(0, 10) === data.checkedOn &&
    data.checkedOn >= snapshot.checkedOn &&
    data.checkedOn <= new Date().toISOString().slice(0, 10)
  );
}

export function reviewLabel(count: number): string {
  if (count === 0) return 'View on Google';
  return `Read ${count} Google ${count === 1 ? 'review' : 'reviews'}`;
}
