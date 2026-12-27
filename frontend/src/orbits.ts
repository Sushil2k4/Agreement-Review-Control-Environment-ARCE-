import * as T from "three";

// Three indexed trails, sharing one immutable buffer and one draw call.
export function orbits(scene: T.Scene, camera: T.Camera) {
  const count = 384;
  const seeds = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    seeds.set(
      [(i % 128) / 128, Math.floor(i / 128), Math.sin(i * 31.34)],
      i * 3,
    );
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.BufferAttribute(seeds, 3));
  const uniforms = {
    phase: { value: 0 },
    focus: { value: -1 },
    depth: { value: 0 },
    day: { value: 0 },
  };
  const material = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `
 uniform float phase,focus,depth;
 varying float intensity;
 void main(){
 float lane=position.y;
 float trail=position.x;
 float angle=phase*4.7+lane*2.0944-trail*1.65+depth*.9;
 float radius=(1.98+.1*lane+.07*position.z*trail)*smoothstep(0.,.46,phase);
 vec3 point=vec3(cos(angle)*radius,sin(angle)*radius*.89,sin(angle*2.+lane)*.72);
 point.xy+=vec2(.1,-.15)*position.z*trail;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(point,1.);
 gl_PointSize=1.2+2.8*(1.-trail);
 float selected=1.-step(.4,abs(focus-lane));
 intensity=(1.-trail)*(.82+.18*position.z)*(.88-.65*smoothstep(.63,1.,phase)+selected*.65+depth*.32);
 }`,
    fragmentShader: `
 uniform float day;
 varying float intensity;
 void main(){
 float falloff=1.-smoothstep(.04,.5,length(gl_PointCoord-.5));
 gl_FragColor=vec4(mix(vec3(1.,.82,.52),vec3(.45,.24,.08),day),intensity*falloff);
 }`,
  });
  const points = new T.Points(geometry, material);
  points.frustumCulled = false;
  scene.add(points);
  return {
    update(phase: number, index: number, depth: number) {
      points.quaternion.copy(camera.quaternion);
      uniforms.phase.value = phase;
      uniforms.focus.value = index;
      uniforms.depth.value = depth;
      uniforms.day.value =
        document.documentElement.dataset.theme === "light" ? 1 : 0;
    },
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}
