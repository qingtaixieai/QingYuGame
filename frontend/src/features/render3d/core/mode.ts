/** Explicit, isolated opt-in; the published 2D entry remains the default until parity gates pass. */
export function is3D() { return typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('renderer') === '3d'; }
