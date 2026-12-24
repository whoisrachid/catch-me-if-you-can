/** Petits compléments pour les téléphones dont le navigateur n'est plus tout récent. */
if (!Array.prototype.at) Object.defineProperty(Array.prototype, 'at', { value(this: unknown[], i: number) { return this[i < 0 ? this.length + i : i]; }, configurable: true, writable: true });
const C = CanvasRenderingContext2D.prototype as any;
if (!C.roundRect) C.roundRect = function (x: number, y: number, w: number, h: number, r: number) { this.moveTo(x + r, y); this.arcTo(x + w, y, x + w, y + h, r); this.arcTo(x + w, y + h, x, y + h, r); this.arcTo(x, y + h, x, y, r); this.arcTo(x, y, x + w, y, r); this.closePath(); };
export {};
