import * as THREE from 'three';
/** Reconstruit une forme de base avec moins de facettes, pour les petits appareils et les silhouettes lointaines. */
export function cheap(g: THREE.BufferGeometry, k = 0.55): THREE.BufferGeometry {
  const p = (g as any).parameters, n = (v: number | undefined, lo: number) => Math.max(lo, Math.round((v ?? lo) * k)); if (!p) return g;
  switch (g.type) {
    case 'SphereGeometry': return new THREE.SphereGeometry(p.radius, n(p.widthSegments, 5), n(p.heightSegments, 4), p.phiStart, p.phiLength, p.thetaStart, p.thetaLength);
    case 'CylinderGeometry': return new THREE.CylinderGeometry(p.radiusTop, p.radiusBottom, p.height, n(p.radialSegments, 5), 1, p.openEnded, p.thetaStart, p.thetaLength);
    case 'ConeGeometry': return p.radialSegments < 6 ? g : new THREE.ConeGeometry(p.radius, p.height, n(p.radialSegments, 5));
    case 'TorusGeometry': return new THREE.TorusGeometry(p.radius, p.tube, 4, n(p.tubularSegments, 9), p.arc);
    case 'CapsuleGeometry': return new THREE.CapsuleGeometry(p.radius, p.height, 1, 5);
    case 'LatheGeometry': return new THREE.LatheGeometry(p.points, n(p.segments, 7), p.phiStart, p.phiLength);
    case 'TubeGeometry': return new THREE.TubeGeometry(p.path, 7, p.radius, 4);
    default: return g;
  }
}
