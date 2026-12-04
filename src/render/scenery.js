// Sky, light, fog and the ocean sphere.
import * as THREE from 'three';
import { PLANET_RADIUS } from '../config.js';
import { OCEAN_W, OCEAN_H } from './ocean.js';

export const SKY = new THREE.Color('#8fd3f4');

export function createScenery(scene) {
  scene.background = SKY;
  scene.fog = new THREE.Fog(SKY, 160, 620);
  scene.add(new THREE.HemisphereLight('#ffffff', '#5b8fa8', 0.9));
  const sun = new THREE.DirectionalLight('#fff4d6', 1.6);
  sun.position.set(300, 900, 400);
  scene.add(sun);
  const water = new THREE.Mesh(
    new THREE.SphereGeometry(PLANET_RADIUS, OCEAN_W, OCEAN_H),
    new THREE.MeshPhongMaterial({ color: '#38bde6', transparent: true, opacity: 0.62, shininess: 80, specular: '#bfefff' }),
  );
  water.renderOrder = 1;
  scene.add(water);
  return { sun, water };
}
