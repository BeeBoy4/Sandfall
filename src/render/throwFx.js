// Little arc of sand flying from the player's hand to where it lands.
import * as THREE from 'three';

const MAT = new THREE.MeshLambertMaterial({ color: '#f3d58c' });
const GEO = new THREE.SphereGeometry(0.04, 4, 3);

export function createThrowFx(scene) {
  const flights = [];
  return {
    launch(from, to) {
      const g = new THREE.Group();
      for (let k = 0; k < 14; k++) {
        const m = new THREE.Mesh(GEO, MAT);
        m.userData.off = new THREE.Vector3((Math.random() - 0.5) * 0.25, (Math.random() - 0.5) * 0.25, (Math.random() - 0.5) * 0.25);
        g.add(m);
      }
      scene.add(g);
      flights.push({ g, from: from.clone(), to: to.clone(), up: from.clone().normalize(), t: 0 });
    },
    update(dt) {
      for (let i = flights.length - 1; i >= 0; i--) {
        const f = flights[i];
        f.t += dt / 0.4;
        if (f.t >= 1) { scene.remove(f.g); flights.splice(i, 1); continue; }
        const p = f.from.clone().lerp(f.to, f.t).addScaledVector(f.up, Math.sin(f.t * Math.PI) * 2);
        f.g.children.forEach((m) => m.position.copy(p).addScaledVector(m.userData.off, f.t));
      }
    },
  };
}
